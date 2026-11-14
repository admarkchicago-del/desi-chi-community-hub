type ProcessingResult = { continue_processing?: unknown; remaining?: unknown; [key:string]:unknown };
/** No transport-error retry: stop immediately on auth, conflict, outage or CPU failure. */
export async function finishMediaProcessing(request:()=>Promise<ProcessingResult>):Promise<ProcessingResult> {
  let previous=8;
  for(let step=0;step<8;step++){
    const result=await request();
    if(result.continue_processing===undefined||result.continue_processing===false)return result;
    if(result.continue_processing!==true||!Number.isInteger(result.remaining)||
      typeof result.remaining!=='number'||result.remaining<1||result.remaining>=previous){
      throw new Error('Image preparation made no progress; refresh before retrying.');
    }
    previous=result.remaining;
  }
  throw new Error('Image preparation did not finish; refresh before retrying.');
}