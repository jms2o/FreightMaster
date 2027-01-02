'use client';
import {useLanguage} from "@/app/language";
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ArrowUpRight, Check, CheckCircle2, Copy, FileUp, LoaderCircle, X } from 'lucide-react';
import { DRIVER_REQUIREMENTS, MAX_DOCUMENT_BYTES } from '@/lib/recruitment-constants';
export default function ApplicationForm({promotionId='',companyName='Freight Master',companyId='freight-master'}:{promotionId?:string;companyName?:string;companyId?:string}) {
    const { t,locale } = useLanguage();
    const [selected, setSelected] = useState<Record<string, string>>({});
    const [error, setError] = useState('');
    const [reference, setReference] = useState('');
    const [busy, setBusy] = useState(false);
    const [dirty,setDirty]=useState(false),[copied,setCopied]=useState(false);
    useEffect(()=>{const warn=(event:BeforeUnloadEvent)=>{if(dirty&&!reference){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty,reference]);
    const [registered,setRegistered]=useState(false),[reusable,setReusable]=useState<string[]>([]),[reuse,setReuse]=useState(false),[saveDocuments,setSaveDocuments]=useState(false);
    useEffect(()=>{fetch(`/api/driver/documents?company=${encodeURIComponent(companyId)}`,{cache:'no-store'}).then(r=>r.json()).then(result=>{setRegistered(Boolean(result.authenticated));setReusable((result.documents||[]).map((document:{kind:string})=>document.kind))}).catch(()=>{});},[companyId]);
    const errorRef = useRef<HTMLParagraphElement>(null);
    const inputs = useRef<Record<string, HTMLInputElement | null>>({});
    const count = Object.values(selected).filter(Boolean).length;
    function selectDocument(event: ChangeEvent<HTMLInputElement>, key: string) {
        const file = event.currentTarget.files?.[0];
        setError('');
        if (file && (file.size > MAX_DOCUMENT_BYTES || !/\.(pdf|jpe?g|png)$/i.test(file.name))) {
            setError('Usa archivos PDF, JPG o PNG de hasta 3 MB cada uno.');
            event.currentTarget.value = '';
            setSelected(current => ({ ...current, [key]: '' }));
            return;
        }
        setSelected(current => ({ ...current, [key]: file?.name || '' }));
    }
    function removeDocument(key: string) { if (inputs.current[key])
        inputs.current[key]!.value = ''; setSelected(current => ({ ...current, [key]: '' })); }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy)
            return;
        const form = event.currentTarget, data = new FormData(form);
        setError('');
        setBusy(true);
        try {
            const response = await fetch('/api/applications', { method: 'POST', body: data });
            let result: {
                error?: string;
                reference?: string;
            };
            try {
                result = await response.json();
            }
            catch {
                throw Error('No se pudo enviar la solicitud. Intenta nuevamente con archivos más pequeños.');
            }
            if (!response.ok || !result.reference)
                throw Error(result.error || 'No pudimos guardar tu solicitud. Intenta nuevamente.');
            setReference(result.reference);
            setDirty(false);
            form.reset();
            setSelected({});
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'No se pudo enviar la solicitud.');
            requestAnimationFrame(() => errorRef.current?.focus());
        }
        finally {
            setBusy(false);
        }
    }
    if (reference)
        return <section className="application-received" role="status" aria-live="polite"><CheckCircle2 size={44} strokeWidth={1.3}/><span className="eyebrow dark">{t("SOLICITUD REGISTRADA")}</span><h2>{locale==='en'?'Application received':'Solicitud recibida'}</h2><p>{(locale==='en'?`Your application is awaiting review by ${companyName}.`:`Tu solicitud está pendiente de revisión por ${companyName}.`)}</p><p>{t("Conserva tu folio:")}</p><strong className="application-reference">{reference}</strong><button type="button" className="application-copy" onClick={()=>void navigator.clipboard.writeText(reference).then(()=>setCopied(true))}><Copy size={16}/>{copied?(locale==='en'?'Copied':'Copiado'):(locale==='en'?'Copy number':'Copiar folio')}</button><div className="application-confirm-links"><a className="button wine" href="/seguimiento">{locale==='en'?'Track my application':'Consultar mi solicitud'}<ArrowUpRight size={18}/></a><a href="/">{locale==='en'?'Back to home':'Volver al inicio'}</a></div></section>;
    return <form className="application-form" onSubmit={submit} onChange={()=>setDirty(true)} aria-busy={busy}>
    {promotionId&&<input type="hidden" name="promotion_id" value={promotionId}/>}
    <fieldset disabled={busy}>
      <legend>{t("02 / TU SOLICITUD")}</legend><h2>{t("Cu\u00E9ntanos de ti.")}</h2><p className="application-help">{t("Los campos marcados con * son obligatorios.")}</p>
      <label htmlFor="application-name">{t("Nombre completo *")}<input id="application-name" name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>
      <div className="application-contact"><label htmlFor="application-email">{t("Correo electr\u00F3nico *")}<input id="application-email" name="email" type="email" autoComplete="email" required maxLength={254}/></label><label htmlFor="application-phone">{t("Tel\u00E9fono *")}<input id="application-phone" name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={40}/></label></div>
      <label htmlFor="application-company">{t("Empresa o raz\u00F3n social ")}<span className="field-optional">{t("(opcional)")}</span><input id="application-company" name="company" autoComplete="organization" maxLength={150}/></label>
      <div className="application-honeypot" aria-hidden="true"><label htmlFor="application-website">{t("Dejar vac\u00EDo")}<input id="application-website" name="website" tabIndex={-1} autoComplete="off"/></label></div>
      <div className="application-documents-heading"><h3>{t("Sube tus documentos")}</h3><span aria-live="polite">{count}{t(" de 6")}</span></div><p id="document-help" className="application-help">{t("Un archivo por requisito. PDF, JPG o PNG, m\u00E1ximo 3 MB por archivo. Los seis documentos son obligatorios.")}</p>
      {registered&&<><label className="application-consent"><input type="checkbox" name="reuse_consent" value="yes" checked={reuse} onChange={event=>setReuse(event.target.checked)}/><span>{locale==='en'?`I authorize reuse of my valid documents for this application to ${companyName}. Insurance is specific to this company.`:`Autorizo reutilizar mis documentos vigentes para esta postulación dirigida a ${companyName}. El seguro es específico de esta empresa.`}</span></label><label className="application-consent"><input type="checkbox" name="save_documents" value="yes" checked={saveDocuments} onChange={event=>setSaveDocuments(event.target.checked)}/><span>{locale==='en'?'Save new document versions for future applications. Enter each expiry date.':'Guardar nuevas versiones para futuras postulaciones. Indica la vigencia de cada documento.'}</span></label></>}
      <div className="application-documents">{DRIVER_REQUIREMENTS.map((requirement, index) => <div className={`application-document ${selected[requirement.key] ? 'has-file' : ''}`} key={requirement.key}>
        <label htmlFor={`document-${requirement.key}`}><span className="document-number">{selected[requirement.key] ? <Check size={17}/> : String(index + 1).padStart(2, '0')}</span><span><b>{t(requirement.label)} *</b><small>{selected[requirement.key] || (reuse&&reusable.includes(requirement.key)?(locale==='en'?'Valid saved version available':'Versión vigente disponible'):t('Seleccionar archivo'))}</small></span><FileUp size={22} strokeWidth={1.4}/></label>
        <input ref={element => { inputs.current[requirement.key] = element; }} id={`document-${requirement.key}`} name={requirement.key} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required={!(reuse&&reusable.includes(requirement.key))} aria-describedby="document-help" onChange={event => selectDocument(event, requirement.key)}/>
        {saveDocuments&&selected[requirement.key]&&<label>{locale==='en'?'Valid until':'Vigente hasta'}<input type="date" name={`valid_until_${requirement.key}`} min={new Date().toISOString().slice(0,10)} required/></label>}
        {selected[requirement.key] && <button className="remove-document" type="button" aria-label={t(`Quitar ${requirement.label}`)} onClick={() => removeDocument(requirement.key)}><X size={16}/></button>}
      </div>)}</div>
      <label className="application-consent"><input type="checkbox" name="consent" value="yes" required/><span>{(locale==='en'?`I authorize ${companyName} to use my data and documents to review and follow up on this application. *`:`Autorizo a ${companyName} a utilizar mis datos y documentos para revisar y dar seguimiento a esta solicitud. *`)}</span></label>
      <p className="application-help">{t("Los documentos se consultan desde administraci\u00F3n. El env\u00EDo no confirma una contrataci\u00F3n.")}</p>
      <p ref={errorRef} tabIndex={-1} className="application-error" role="alert">{t(error)}</p>
      <button className="button wine application-submit" type="submit" disabled={busy}>{busy ? t('Enviando solicitud…') : t('Enviar mi solicitud')}{busy ? <LoaderCircle className="application-spinner" size={18}/> : <ArrowUpRight size={18}/>}</button>
      {busy && <p className="application-help" role="status">{t("Estamos cargando tus documentos. Mant\u00E9n esta p\u00E1gina abierta hasta recibir tu folio.")}</p>}
    </fieldset>
  </form>;
}
