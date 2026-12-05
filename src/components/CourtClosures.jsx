import {useEffect,useState} from 'react';
import {getCourtClosures,saveCourtClosure,deleteCourtClosure} from '../adminApi';
import Modal from './Modal';
export default function CourtClosures({courts}) {
 const [rows,setRows]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[formError,setFormError]=useState('');
 async function reload(){setLoading(true);setError('');try{setRows(await getCourtClosures());}catch(e){setError(e.message);}finally{setLoading(false);}}
 useEffect(()=>{let active=true;getCourtClosures().then(v=>{if(active)setRows(v);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
 function open(row){setFormError('');setForm(row?{...row}:{courtId:courts[0]?.courtId??'',startDate:'',endDate:'',reason:''});}
 const field=k=>e=>setForm(f=>({...f,[k]:e.target.value}));
 async function save(e){e.preventDefault();setBusy(true);setFormError('');try{await saveCourtClosure(form.closureId,{courtId:Number(form.courtId),startDate:form.startDate,endDate:form.endDate,reason:form.reason});setForm(null);await reload();}catch(e){setFormError(e.message);}finally{setBusy(false);}}
 async function remove(id){if(!window.confirm('Remove this closure? Normal availability will resume.'))return;setBusy(true);try{await deleteCourtClosure(id);await reload();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <section className="adm-card" aria-label="Scheduled closures" style={{marginTop:24,padding:20}}>
 <div className="adm-hero-inner"><div><h2>Scheduled closures</h2><p>Manage temporary court unavailability.</p></div><button className="adm-btn adm-btn-primary" disabled={busy||!courts.length} onClick={()=>open(null)}>+ Add closure</button></div>
 {error&&<p className="adm-message error" role="alert">{error} <button className="adm-btn" onClick={reload}>Retry</button></p>}
 {loading?<p className="adm-loading">Loading closures...</p>:!error&&(!rows.length?<p>No scheduled closures.</p>:<div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Court</th><th>Start date</th><th>End date</th><th>Reason</th><th>Actions</th></tr></thead><tbody>{rows.map(row=><tr key={row.closureId}><td>{row.courtName}</td><td>{row.startDate}</td><td>{row.endDate}</td><td>{row.reason}</td><td><div className="adm-actions"><button className="adm-btn" disabled={busy} onClick={()=>open(row)}>Edit</button><button className="adm-btn" disabled={busy} onClick={()=>remove(row.closureId)}>Remove</button></div></td></tr>)}</tbody></table></div>)}
 {form&&<Modal title={form.closureId?'Edit closure':'Add closure'} onClose={()=>{if(!busy)setForm(null);}}><form onSubmit={save}>
 {formError&&<p className="adm-form-error" role="alert">{formError}</p>}
 <div className="adm-field"><label htmlFor="closureCourt">Court</label><select id="closureCourt" value={form.courtId} onChange={field('courtId')} disabled={!!form.closureId||busy} required>{courts.map(c=><option key={c.courtId} value={c.courtId}>{c.courtName}</option>)}</select></div>
 <div className="adm-field-row"><div className="adm-field"><label htmlFor="closureStart">Start date</label><input id="closureStart" type="date" required value={form.startDate} onChange={field('startDate')}/></div><div className="adm-field"><label htmlFor="closureEnd">End date</label><input id="closureEnd" type="date" required min={form.startDate} value={form.endDate} onChange={field('endDate')}/></div></div>
 <div className="adm-field"><label htmlFor="closureReason">Reason</label><textarea id="closureReason" required maxLength={255} value={form.reason} onChange={field('reason')}/></div><p>Closures cannot conflict with active reservations.</p><div className="adm-modal-actions"><button type="button" className="adm-btn" disabled={busy} onClick={()=>setForm(null)}>Cancel</button><button className="adm-btn adm-btn-save" disabled={busy}>{busy?'Saving...':'Save closure'}</button></div></form></Modal>}
 </section>;
}
