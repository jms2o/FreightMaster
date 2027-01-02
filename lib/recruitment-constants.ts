export const DRIVER_REQUIREMENTS=[
 {key:'w9',label:'W9',description:'Formulario W9.'},
 {key:'authority',label:'Operational Authority (MC / DOT)',description:'Documento de autoridad operativa MC / DOT.'},
 {key:'insurance',label:'Current Insurance',description:'Certificado de seguro vigente con el Certificate holder indicado.'},
 {key:'voided_check',label:'Voided Check',description:'Cheque anulado.'},
 {key:'cdl',label:'CDL (Driver License)',description:'Licencia de conducir comercial.'},
 {key:'registration',label:'Registration',description:'Documento de registro.'},
] as const;
export const MAX_DOCUMENT_BYTES=3*1024*1024;
export const MAX_APPLICATION_BYTES=19*1024*1024;
export const APPLICATION_STATUSES=['new','reviewing','contacted','closed'] as const;
export type ApplicationStatus=typeof APPLICATION_STATUSES[number];
export const STATUS_LABELS:Record<ApplicationStatus,string>={new:'Nueva',reviewing:'En revisión',contacted:'Contactado',closed:'Cerrada'};
export type RequirementKey=typeof DRIVER_REQUIREMENTS[number]['key'];
