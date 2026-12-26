import {difficultyConfig,reviewType} from './rules.js?v=4.0.0-release';
import {rankedEntries} from './progress.js?v=4.0.0-release';
import {TRASH_TYPES} from './catalog.js?v=4.0.0-release';

// Reachable food totals include the opening jellyfish and exclude the final
// waves still far offshore at 120 s. Checked by full controller runs.
const reachableFood={easy:26,normal:31,hard:38};

// Pure data for localized result copy. Call after this result has been saved;
// a lower-ranked result may already have fallen outside the stored top ten.
export function nextChallenge(board,round,resultId){
  const config=difficultyConfig(round?.difficulty);
  const limit=reachableFood[config.id],ceiling=(limit+Math.floor(limit/5))*10;
  const entries=rankedEntries(board,config.id,round?.species),ownIndex=entries.findIndex(e=>e.id===resultId);
  const others=entries.filter(e=>e.id!==resultId),score=Math.max(0,round?.score??0);
  const rank=ownIndex<0?0:ownIndex+1;
  let kind,targetEntry=null,targetRank=null;
  if(round?.outcome==='success'&&score>=ceiling)kind='perfect';
  else if(!others.length)kind='first';
  else if(ownIndex===0)kind='leader';
  else if(ownIndex>0){kind='chase';targetEntry=entries[ownIndex-1];targetRank=ownIndex;}
  else{kind='enter';targetEntry=entries.at(-1);targetRank=entries.length;}
  // Beat the next score without asking the player to exceed a perfect run.
  if(targetEntry?.score===ceiling&&score<ceiling)kind='match';
  const targetScore=targetEntry?Math.min(ceiling,(Math.floor(targetEntry.score/10)+1)*10):null;
  const pointsNeeded=targetScore===null?0:Math.max(0,targetScore-score);
  const remaining=Math.max(0,config.goal-(round?.jellies??0));
  const type=reviewType(round??{mistakes:{},lastMistake:null});
  const tip=kind==='perfect'?'perfect':round?.plastic>0&&TRASH_TYPES.includes(type)?'recognize':remaining?'food':'streak';
  const streakTarget=Math.min(limit,(Math.floor(Math.max(0,round?.bestStreak??0)/5)+1)*5);
  return {kind,rank,targetScore,targetRank,pointsNeeded,tip,type,remaining,streakTarget};
}
