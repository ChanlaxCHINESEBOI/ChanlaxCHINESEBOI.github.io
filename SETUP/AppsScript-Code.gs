// BBJ Challenge submissions backend.
// 1. Create a NEW, private Google Sheet for submissions.
// 2. Copy its spreadsheet ID into REVIEW_SHEET_ID below.
// 3. Deploy as a Web App: Execute as Me, Access: Anyone.
// 4. Copy the /exec URL into submit-config.js on your website.
const REVIEW_SHEET_ID = '1wy257KNC0stU5DMcqUxJifZlKOtLDojJ7X1lAPpIUKY';
const TAB_NAME = 'Submissions';
const HEADERS = ['Submitted at','Status','Level name','Level ID','Creator','Verifier','Length (seconds)','Gameplay focus','Verification video','Discord','Notes'];
function doGet(){
  return HtmlService.createHtmlOutput('BBJ submission endpoint is active. Submit through bbjlist.space.');
}
function doPost(e){
  try{
    if(REVIEW_SHEET_ID.indexOf('PASTE_')===0)throw Error('Owner has not configured the review spreadsheet.');
    const p=e&&e.parameter||{};
    if(String(p.website||'').trim())throw Error('Submission rejected.');
    const name=String(p.levelName||'').trim();
    const id=String(p.levelId||'').trim();
    const creator=String(p.creator||'').trim();
    const verifier=String(p.verifier||'').trim();
    const duration=Number(p.length);
    const video=String(p.video||'').trim();
    if(!name||name.length>100||!/^\d{4,12}$/.test(id)||!creator||creator.length>80||!verifier||verifier.length>80)throw Error('Missing or invalid level details.');
    if(!isFinite(duration)||duration<=0||duration>30)throw Error('Level must be 30 seconds or shorter.');
    if(!/^https?:\/\/\S+$/i.test(video)||video.length>500)throw Error('Enter a valid video URL.');
    if(p.agreed!=='on')throw Error('Please confirm you followed the rules.');
    const focus=String(p.focus||'').slice(0,40);
    const discord=String(p.discord||'').slice(0,80);
    const notes=String(p.notes||'').slice(0,1000);
    // Treat all user-provided values as plain text to prevent spreadsheet formula execution.
    const safe=value=>{
      const s=String(value);
      return /^[\s]*[=+\-@]/.test(s)?"'"+s:s;
    };
    const lock=LockService.getScriptLock();
    lock.waitLock(15000);
    try{
      const sheetFile=SpreadsheetApp.openById(REVIEW_SHEET_ID);
      let sheet=sheetFile.getSheetByName(TAB_NAME);
      if(!sheet)sheet=sheetFile.insertSheet(TAB_NAME);
      if(sheet.getLastRow()===0)sheet.appendRow(HEADERS);
      sheet.appendRow([new Date(),'PENDING',safe(name),safe(id),safe(creator),safe(verifier),duration,safe(focus),safe(video),safe(discord),safe(notes)]);
    }finally{lock.releaseLock();}
    return respond({ok:true});
  }catch(err){
    return respond({ok:false,error:String(err.message||'Submission failed.').slice(0,180)});
  }
}
function respond(data){
  const payload=JSON.stringify(Object.assign({source:'bbj-challenge-submit'},data)).replace(/</g,'\\u003c');
  const html='<!doctype html><html><body><script>parent.postMessage('+payload+',\"*\");<\/script></body></html>';
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
