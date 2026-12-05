'use strict';
(() => {
  const form=document.getElementById('challengeSubmitForm');
  if(!form) return;
  const button=document.getElementById('challengeSubmitBtn');
  const feedback=document.getElementById('submitFeedback');
  const setup=document.getElementById('submitSetup');
  const endpoint=String(window.BBJ_SUBMIT_ENDPOINT||'').trim();
  const connected=/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(endpoint);
  const setStatus=(message,type='')=>{
    feedback.textContent=message;
    feedback.className='submit-feedback'+(type?' is-'+type:'');
  };
  if(!connected){
    setup.hidden=false;
    button.disabled=true;
    setStatus('The submission form will open once the owner connects the review sheet.');
    return;
  }
  const iframe=document.createElement('iframe');
  iframe.name='bbj-submission-target';
  iframe.title='Submission response';
  iframe.style.display='none';
  document.body.append(iframe);
  form.target=iframe.name;
  form.action=endpoint;
  form.method='POST';
  let awaiting=false;
  let timeout=null;
  const finish=(ok,message)=>{
    if(!awaiting)return;
    awaiting=false;
    clearTimeout(timeout);
    button.disabled=false;
    button.textContent='Send for review →';
    setStatus(message,ok?'success':'error');
    if(ok)form.reset();
  };
  window.addEventListener('message',event=>{
    if(!awaiting || !/^https:\/\/([a-z0-9-]+\.)*(googleusercontent\.com|google\.com)$/.test(event.origin))return;
    const data=event.data;
    if(!data || data.source!=='bbj-challenge-submit')return;
    finish(data.ok===true,data.ok===true?'Submission received! It is now waiting for review.':String(data.error||'Could not submit. Please try again.'));
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(awaiting)return;
    const fields=new FormData(form);
    const levelId=String(fields.get('levelId')||'').trim();
    const duration=Number(fields.get('length'));
    const video=String(fields.get('video')||'').trim();
    let url;
    try{url=new URL(video);}catch{url=null;}
    if(!form.reportValidity() || !/^\d{4,12}$/.test(levelId) || !Number.isFinite(duration) || duration<=0 || duration>30 || !url || !/^https?:$/.test(url.protocol)){
      setStatus('Check your details. The ID must be numeric, length at most 30 seconds, and proof must be a valid URL.','error');
      return;
    }
    if(!fields.get('agreed')){
      setStatus('Please confirm you followed the BBJ rules.','error');
      return;
    }
    awaiting=true;
    button.disabled=true;
    button.textContent='Sending…';
    setStatus('Sending your challenge for review…');
    timeout=setTimeout(()=>finish(false,'No confirmation received. Check your connection, or contact Ch4nlax on Discord: xgj7.'),20000);
    HTMLFormElement.prototype.submit.call(form);
  });
})();
