import test from 'node:test';
import assert from 'node:assert/strict';
import {selectScannerNrKey as select} from '../alberta-scanner-test/src/scanner-key-reader.js';
const mk=(status,rawText,review,available=true)=>({status,rawText,review,nrIndependentTrace:{available}});
test("NR key rescue",()=>assert((()=>{const r=select(mk("single","12  ",false),mk("unreadable",null,true));return r.rawText==="12  "&&!r.review&&r.nrIndependentTrace.independentOnly;})()));
test("NR key conflict",()=>assert((()=>{const r=select(mk("single","12  ",false),mk("single","13  ",false));return r.review&&r.rawText===null;})()));
test("NR missing cohort legacy fallback",()=>assert((()=>select(mk("unreadable",null,true,false),mk("single","13  ",false)).rawText==="13  ")()));
test("NR ambiguous independent cannot be overridden",()=>assert((()=>select(mk("multiple",null,true),mk("single","13  ",false)).review)()));
