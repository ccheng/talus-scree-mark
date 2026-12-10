import { grayAt } from './omr-image.js';
import { project,fitProjectiveSamples,invertProjective } from './projective.js';

const scale = 2;
const patchRadius = 12;
const searchRadius = 20;
const patchWidth = 2 * patchRadius + 1;
const patchSize = patchWidth ** 2;
const halfWindow = patchRadius + searchRadius;
const windowWidth = 2 * halfWindow + 1;
const minimumSeparation = 11;
const maximumDistance = 70;
// Local affine extrapolation is only warranted within one landmark spacing
// plus the half-width of a reference patch beyond the observed region.
const localWitnessMargin = minimumSeparation + patchRadius / scale;
const maxPerBlock = 6;
const maxMixedPerBlock = 10;
const maxSites = 96;
const margin = halfWindow / scale;

function distanceToBlock(x, y, bounds) {
  return Math.hypot(Math.max(0, bounds.x - x, x - bounds.x - bounds.width),
    Math.max(0, bounds.y - y, y - bounds.y - bounds.height));
}

function outsideAnswerInk(x, y, components) {
  // Use a square exclusion because the whole sampled patch is square.
  return components.every(({ bounds }) => x < bounds.x - 7 || x > bounds.x + bounds.width + 7 ||
    y < bounds.y - 7 || y > bounds.y + bounds.height + 7);
}

function sample(gray, matrix, x, y) {
  const point = project(matrix, x, y);
  return point ? grayAt(gray, point.x, point.y) : NaN;
}

function raster(gray, matrix, x, y, width, height) {
  const values = new Uint8Array(width * height);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const intensity = sample(gray, matrix, x + col / scale, y + row / scale);
      values[row * width + col] = Number.isFinite(intensity) ? Math.round(intensity) : 255;
    }
  }
  return values;
}

function longRules(values, width, height) {
  const mask = new Uint8Array(values.length);
  // Mark straight ink spans of at least 20 points. With a full two-axis
  // corner test below, uniform line interiors supply no landmark.
  const mark = (count, length, stride, jump) => {
    for (let line = 0; line < count; line++) {
      const start = line * jump;
      for (let pos = 0; pos < length;) {
        const first = pos++;
        if (values[start + first * stride] >= 150) continue;
        while (pos < length && values[start + pos * stride] < 150) pos++;
        if (pos - first >= 40) {
          for (let i = first; i < pos; i++) mask[start + i * stride] = 1;
        }
      }
    }
  };
  mark(height, width, 1, width);
  mark(width, height, width, 1);
  return mask;
}

function cornerScore(values, width, center) {
  let xx = 0, yy = 0, xy = 0;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const index = center + dy * width + dx;
      const gx = values[index + 1] - values[index - 1];
      const gy = values[index + width] - values[index - width];
      xx += gx * gx;
      yy += gy * gy;
      xy += gx * gy;
    }
  }
  return (xx + yy - Math.hypot(xx - yy, 2 * xy)) / 2;
}

function patchAt(values, width, x, y) {
  let patch = '';
  let sum = 0, square = 0;
  for (let dy = -patchRadius; dy <= patchRadius; dy++) {
    for (let dx = -patchRadius; dx <= patchRadius; dx++) {
      const value = values[(y + dy) * width + x + dx] >> 4;
      sum += value;
      square += value * value;
      patch += value.toString(16);
    }
  }
  return square / patchSize - (sum / patchSize) ** 2 >= (24 / 16) ** 2 ? patch : undefined;
}

export function enrollPrintedLandmarks(gray, matrix, page, components) {
  const width = Math.ceil(page.width * scale);
  const height = Math.ceil(page.height * scale);
  const values = raster(gray, matrix, 0, 0, width, height);
  const rules = longRules(values, width, height);
  const candidates = [];
  const edge = halfWindow;
  const writable=(x,y)=>components.some(b=>b.kind==='nr'&&b.items.some(i=>x>=i.bounds.x-7&&x<=i.bounds.x+i.bounds.width+7&&y>=i.bounds.y-58&&y<i.bounds.y));
  for (let y = edge; y < height - edge; y++) {
    for (let x = edge; x < width - edge; x++) {
      const index = y * width + x;
      const structural=Boolean(rules[index]);
      if(!structural&&(x%3||y%3||Math.abs(values[index+1]-values[index-1])+Math.abs(values[index+width]-values[index-width])<35||writable(x/scale,y/scale)))continue;
      if (!outsideAnswerInk(x / scale, y / scale, components)) continue;
      if (!components.some(({ bounds }) => distanceToBlock(x / scale, y / scale, bounds) <= maximumDistance)) continue;
      const score = cornerScore(values, width, index);
      if (score > (structural?45000:90000)) candidates.push({ x, y, score, structural });
    }
  }
  candidates.sort((a, b) => Number(b.structural)-Number(a.structural)||b.score - a.score);
  const sites = [];
  const coverage = new Map();
  let supplementary=0;
  for (const { x, y, structural } of candidates) {
    if(!structural&&supplementary>=24)break;
    const cx = x / scale, cy = y / scale;
    if (sites.some((site) => Math.hypot(site.x - cx, site.y - cy) < minimumSeparation)) continue;
    const nearby = components.filter(({ bounds }) => distanceToBlock(cx, cy, bounds) <= maximumDistance);
    if (nearby.every(({ id }) => (coverage.get(id) ?? 0) >= (components.some(b=>b.kind==='nr')?maxMixedPerBlock:maxPerBlock))) continue;
    const patch = patchAt(values, width, x, y);
    if (!patch) continue;
    sites.push({ x: cx, y: cy, patch });if(!structural)supplementary++;
    for (const { id } of nearby) coverage.set(id, (coverage.get(id) ?? 0) + 1);
    if (sites.length >= maxSites) break;
  }
  return sites;
}

export function copyPrintedLandmarks(sites, page, components) {
  if (sites === undefined) return [];
  const invalid = () => { throw new TypeError('The saved printed landmark evidence is invalid.'); };
  if (!Array.isArray(sites) || sites.length > maxSites) invalid();
  return sites.map((site, index) => {
    const { x, y, patch } = site ?? {};
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < margin || y < margin ||
        x > page.width - margin || y > page.height - margin || !outsideAnswerInk(x, y, components) ||
        typeof patch !== 'string' || patch.length !== patchSize || !/^[0-9a-f]+$/.test(patch) ||
        sites.slice(0, index).some((prior) => Math.hypot(prior.x - x, prior.y - y) < minimumSeparation)) invalid();
    return { x, y, patch };
  });
}

function match(gray, transform, { x, y, patch }) {
  const samples = [-margin, margin];
  if (samples.some((dy) => samples.some((dx) => !Number.isFinite(sample(gray, transform, x + dx, y + dy))))) return null;
  const scan = raster(gray, transform, x - margin, y - margin, windowWidth, windowWidth);
  const template = Float64Array.from(patch, (hex) => Number.parseInt(hex, 16));
  const mean = template.reduce((sum, value) => sum + value, 0) / patchSize;
  let energy = 0;
  for (let i = 0; i < patchSize; i++) {
    template[i] -= mean;
    energy += template[i] ** 2;
  }
  if (energy < patchSize * (24 / 16) ** 2) return null;
  const side = searchRadius * 2 + 1;
  const scores = new Float32Array(side ** 2);
  let best = -1, bx = 0, by = 0;
  for (let top = 0; top < side; top++) {
    for (let left = 0; left < side; left++) {
      let sum = 0, square = 0, covariance = 0;
      let i = 0;
      for (let row = 0; row < patchWidth; row++) {
        const start = (top + row) * windowWidth + left;
        for (let col = 0; col < patchWidth; col++) {
          const value = scan[start + col];
          sum += value;
          square += value * value;
          covariance += value * template[i++];
        }
      }
      const variance = square - sum ** 2 / patchSize;
      const score = variance > 0 ? covariance / Math.sqrt(variance * energy) : -1;
      scores[top * side + left] = score;
      if (score > best) {
        best = score;
        bx = left;
        by = top;
      }
    }
  }
  if (best < .78 || bx === 0 || by === 0 || bx === side - 1 || by === side - 1) return null;
  if (scores.some((value, index) => value > best - .045 &&
    (Math.abs(index % side - bx) > 3 || Math.abs(Math.floor(index / side) - by) > 3))) return null;
  return { x: (bx - searchRadius) / scale, y: (by - searchRadius) / scale, scores, best };
}

function contradicts({ x, y, scores, best }, dx, dy) {
  if (Math.hypot(x - dx, y - dy) <= 3) return false;
  const side = 2 * searchRadius + 1;
  const clamp = (value) => Math.max(0, Math.min(side - 1, Math.round(value * scale) + searchRadius));
  const atX = clamp(dx), atY = clamp(dy);
  let aligned = -1;
  for (let y = Math.max(0, atY - 2); y <= Math.min(side - 1, atY + 2); y++) {
    for (let x = Math.max(0, atX - 2); x <= Math.min(side - 1, atX + 2); x++) {
      aligned = Math.max(aligned, scores[y * side + x]);
    }
  }
  return best - aligned > .16;
}

// A printed feature belongs to a spatial region, not every nearby response
// block. Group jointly fitted MC rows by their shared transform. A distant
// feature must never be used to extrapolate a regional affine model.
export function landmarkRegions(profile,pose){
 const groups=new Map();
 for(const b of profile.components){
  const f=pose.refined?.find(r=>r.id===b.id);
  const key=f?JSON.stringify(f.matrix):'global:'+b.id;
  const g=groups.get(key)??{ids:[],matrix:f?.matrix??pose.pageToSource,local:Boolean(f),bounds:[]};
  g.ids.push(b.id);g.bounds.push(b.bounds);groups.set(key,g);
 }
 return [...groups.values()].map(g=>{
  const x=Math.min(...g.bounds.map(b=>b.x)),y=Math.min(...g.bounds.map(b=>b.y));
  return {...g,bounds:{x,y,width:Math.max(...g.bounds.map(b=>b.x+b.width))-x,height:Math.max(...g.bounds.map(b=>b.y+b.height))-y}};
 });
}
export function landmarkOwner(regions,site){
 const ranked=regions.map(r=>({r,d:distanceToBlock(site.x,site.y,r.bounds)})).sort((a,b)=>a.d-b.d);
 const a=ranked[0],b=ranked[1];
 // An ambiguous boundary patch is not evidence against either local model.
 // Its 12pt support window may straddle two deformation regions.
 if(!a||a.d>localWitnessMargin||b&&b.d-a.d<patchRadius/scale)return null;
 return a.r;
}
function checkDeformedLandmarks(gray,profile,pose,sites){
 const regions=landmarkRegions(profile,pose),rows=new Map(regions.map(r=>[r,{id:r.ids[0],itemBlocks:r.ids,matched:0,agreement:0,disagreement:0,unobserved:0,conflicts:[]}]));
 let unassigned=0;
 for(const site of sites){
  const owner=landmarkOwner(regions,site);
  if(!owner){unassigned++;continue;}
  const row=rows.get(owner);
  // Match in the actual regional frame so the patch itself is unwarped,
  // rather than translating an observation measured in the global frame.
  const result=match(gray,owner.matrix,site);
  if(!result){row.unobserved++;continue;}
  row.matched++;
  if(contradicts(result,0,0)){row.disagreement++;row.conflicts.push({x:site.x,y:site.y,dx:result.x,dy:result.y,score:result.best});}
  if(Math.hypot(result.x,result.y)<=3)row.agreement++;
 }
 const blocks=[...rows.values()];
 const status=blocks.some(r=>r.disagreement>=2)?'incompatible':
  blocks.filter(r=>r.matched>0).length>0&&blocks.every(r=>r.disagreement===0)&&blocks.reduce((n,r)=>n+r.agreement,0)>=2?'corroborated':'insufficient';
 return {status,enrolled:sites.length,method:'regional-patch-ownership',unassigned,blocks};
}
export function checkPrintedLandmarks(gray, profile, pose) {
  const sites = profile.printedLandmarks ?? [];
  if (!sites.length) return { status: 'unavailable' };
  if (!pose.refined?.length) return { status: 'not-needed' };
  if(pose.refined.some(r=>r.transform))return checkDeformedLandmarks(gray,profile,pose,sites);
  const matched = new Map();
  const inverse=invertProjective(pose.pageToSource);
  const blocks = pose.refined.map(({ id, dx, dy, matrix, transform }) => {
    const { bounds } = profile.components.find((block) => block.id === id);
    let matchedCount = 0, disagreement = 0, agreement = 0;
    for (const site of sites) {
      if (distanceToBlock(site.x, site.y, bounds) > maximumDistance) continue;
      if (!matched.has(site)) matched.set(site, match(gray, pose.pageToSource, site));
      const result = matched.get(site);
      if (!result) continue;
      matchedCount++;
      // Compare the actual affine offset at each printed feature, not a
      // constant offset estimated at the center of its associated region.
      const source=transform&&matrix&&inverse?project(matrix,site.x,site.y):null;
      const expected=source?project(inverse,source.x,source.y):null;
      const ex=expected?expected.x-site.x:dx,ey=expected?expected.y-site.y:dy;
      if (contradicts(result, ex, ey)) disagreement++;
      if (Math.hypot(result.x - ex, result.y - ey) <= 3) agreement++;
    }
    return { id, matched: matchedCount, disagreement, agreement };
  });
  const status = blocks.some(({ disagreement }) => disagreement >= 2) ? 'incompatible'
    : blocks.every(({ agreement, disagreement }) => agreement >= 2 && disagreement === 0) ? 'corroborated' : 'insufficient';
  return { status, enrolled: sites.length, blocks };
}

// Use non-response print as a separate geometric witness. Select spatially
// distributed landmarks before matching; split fitting and holdout before looking.
export function fitPrintedPose(gray,profile,seed,{responseField=false}={}){
 const sites=profile.printedLandmarks??[];
 if(sites.length<10||!seed)return null;
 const ordered=[...sites].sort((a,b)=>a.y-b.y||a.x-b.x);
 const n=Math.min(16,ordered.length),selected=Array.from({length:n},(_,i)=>ordered[Math.floor(i*(ordered.length-1)/(n-1))]);
 const fit=[],held=[];
 for(const [i,site] of selected.entries()){
  const q=match(gray,seed,site);if(!q)continue;
  const actual=project(seed,site.x+q.x,site.y+q.y);
  if(!actual)continue;
  (i%3===0?held:fit).push({site,actual});
 }
 const bounds=profile.components.map(b=>b.bounds);
 const fieldWidth=responseField?Math.max(...bounds.map(b=>b.x+b.width))-Math.min(...bounds.map(b=>b.x)):profile.page.width;
 const fieldHeight=responseField?Math.max(...bounds.map(b=>b.y+b.height))-Math.min(...bounds.map(b=>b.y)):profile.page.height;
 const coverage=group=>({width:(Math.max(...group.map(q=>q.site.x))-Math.min(...group.map(q=>q.site.x)))/fieldWidth,height:(Math.max(...group.map(q=>q.site.y))-Math.min(...group.map(q=>q.site.y)))/fieldHeight});
 if(fit.length<6||held.length<4)return null;
 const fitCoverage=coverage(fit),heldOutCoverage=coverage(held);
 if([fitCoverage,heldOutCoverage].some(c=>c.width<.27||c.height<.27))return null;
 const matrix=fitProjectiveSamples(fit.map(q=>q.site),fit.map(q=>q.actual)),inverse=matrix&&invertProjective(matrix),old=invertProjective(seed);
 if(!inverse||!old)return null;
 const residual=(group,inv)=>group.map(q=>{const p=project(inv,q.actual.x,q.actual.y);return p?Math.hypot(p.x-q.site.x,p.y-q.site.y):Infinity});
 const before=residual(held,old),after=residual(held,inverse),mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 if(Math.max(...after)>1.2||mean(after)>.60||mean(before)-mean(after)<.45||Math.max(...residual(fit,inverse))>1.5)return null;
 return {matrix,fit:fit.length,heldOut:held.length,fitCoverage,heldOutCoverage,meanBefore:mean(before),meanAfter:mean(after),maxHeldOut:Math.max(...after)};
}

// Independent document identity witness for a partially recovered key. A
// missing reference is not permission. Match print outside answer ink,
// require spatially distributed agreement, and retain explicit contradictions.
// This is image-patch identity, not general OCR.
export function inspectDocumentIdentity(gray,profile,pose){
 const sites=profile.printedLandmarks??[];
 if(sites.length<6)return {status:'unavailable',agreed:0,conflicts:0,regions:[]};
 const regions=landmarkRegions(profile,pose),rows=new Map(regions.map(r=>[r,{ids:r.ids,agreement:0,conflicts:0}]));
 const agreed=[],bad=[],unassignedConflicts=[];
 for(const site of sites){
  const owner=landmarkOwner(regions,site),matrix=owner?.matrix??pose.pageToSource;
  const result=match(gray,matrix,site);if(!result)continue;
  if(contradicts(result,0,0)){bad.push({x:site.x,y:site.y});if(owner)rows.get(owner).conflicts++;else unassignedConflicts.push({x:site.x,y:site.y,dx:result.x,dy:result.y});}
  else if(Math.hypot(result.x,result.y)<=1.5){agreed.push(site);if(owner)rows.get(owner).agreement++;}
 }
 const bounds=profile.components.map(b=>b.bounds),width=Math.max(...bounds.map(b=>b.x+b.width))-Math.min(...bounds.map(b=>b.x)),height=Math.max(...bounds.map(b=>b.y+b.height))-Math.min(...bounds.map(b=>b.y));
 const span=k=>agreed.length?Math.max(...agreed.map(q=>q[k]))-Math.min(...agreed.map(q=>q[k])):0;
 const covered=[...rows.values()].filter(r=>r.agreement>0);
 const status=bad.length?'incompatible':agreed.length>=6&&covered.length>=3&&span('x')>=.45*width&&span('y')>=.30*height?'corroborated':'insufficient';
 return {status,agreed:agreed.length,conflicts:bad.length,unassignedConflicts,regions:[...rows.values()],coverage:{width:span('x')/width,height:span('y')/height}};
}
