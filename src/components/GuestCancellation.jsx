import {useEffect,useState} from 'react';
import {getGuestCancellation,requestGuestCancellation} from '../playerApi';
export default function GuestCancellation({id,token,eligible}) {
 const [data,setData]=useState(null),[error,setError]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let live=true;setData(null);setError('');getGuestCancellation(id,token).then(v=>{if(live)setData(v)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[id,token]);
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{setData(await requestGuestCancellation(id,token,reason))}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <div className="pp-guest-access"><h3>Cancellation</h3>{error&&<p role="alert">{error}</p>}{data&&data.status!=='NONE'?<p>Status: {data.status} · Refund {data.status==='PENDING'?'estimate':''}: ₱{Number(data.refundAmount||0).toFixed(2)}<br/>{data.reason}</p>:data&&eligible?<form onSubmit={submit}><p>Requests must be made more than 24 hours before play. Refunds follow the cancellation policy.</p><label>Reason<textarea required maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label><button disabled={busy} type="submit">Request cancellation</button></form>:null}</div>;
}
