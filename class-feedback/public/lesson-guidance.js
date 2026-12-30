// Teaching suggestions are based on the existing per-point aggregate.
// Red follows the server's threshold (enrollment when known, otherwise responses).
// Yellow is the share of participants who have not fully understood.
export function guidance(point) {
  const n=Number(point.responses);
  if(!Number.isFinite(n)||n<=0)return {level:'empty',uncertainPercent:null};
  const uncertain=Number(point.partial)+Number(point.not_understood);
  const uncertainPercent=Math.round(1000*uncertain/n)/10;
  if(point.needs_review===true)return {level:'review',uncertainPercent};
  if(uncertain*2>n)return {level:'reinforce',uncertainPercent};
  if(Number(point.understood)*2>n)return {level:'ready',uncertainPercent};
  return {level:'observe',uncertainPercent};
}
