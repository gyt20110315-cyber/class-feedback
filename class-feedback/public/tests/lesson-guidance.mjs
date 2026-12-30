import assert from 'node:assert/strict';
import {guidance} from '../public/lesson-guidance.js';
const point=(understood,partial,not_understood,needs_review=false)=>({understood,partial,not_understood,needs_review,responses:understood+partial+not_understood});
assert.deepEqual(guidance(point(0,0,0)),{level:'empty',uncertainPercent:null});
assert.deepEqual(guidance(point(1,0,0)),{level:'ready',uncertainPercent:0});
assert.deepEqual(guidance(point(0,1,0)),{level:'reinforce',uncertainPercent:100});
assert.deepEqual(guidance(point(1,2,0)),{level:'reinforce',uncertainPercent:66.7});
assert.deepEqual(guidance(point(2,1,1)),{level:'observe',uncertainPercent:50});
assert.deepEqual(guidance(point(2,1,0)),{level:'ready',uncertainPercent:33.3});
assert.deepEqual(guidance(point(1,0,2,true)),{level:'review',uncertainPercent:66.7});
assert.deepEqual(guidance(point(1,0,2,false)),{level:'reinforce',uncertainPercent:66.7}); // full group denominator not above 50%
assert.deepEqual(guidance(point(0,1,2,true)),{level:'review',uncertainPercent:100}); // red wins
assert.deepEqual(guidance(point(1,1,2,false)),{level:'reinforce',uncertainPercent:75});
console.log('PASS: empty, majority understood, partially understood, exact 50%, strict majority, server red priority, different denominators');
