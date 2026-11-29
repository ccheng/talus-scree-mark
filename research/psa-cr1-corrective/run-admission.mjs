import * as lat from '../../app/src/psa-nr/semantic-lattice.js';
import * as c from './corrective.mjs';
import {mapSemanticGrid} from '../../app/src/semantic-nr-mapping.js';
import {admissionTests} from './admission.mjs';
console.log(JSON.stringify(admissionTests(lat,c,mapSemanticGrid),null,2));
