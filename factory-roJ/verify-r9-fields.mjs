import {computePassAudit} from './r9-field-audit.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const result=computePassAudit();
mkdirSync('artifacts/r9',{recursive:true});
writeFileSync('artifacts/r9/world-fields.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({source:result.source,passes:result.passes.length,seededFieldsPerPass:result.seededFieldsPerPass,highLevel:result.highLevel},null,2));
