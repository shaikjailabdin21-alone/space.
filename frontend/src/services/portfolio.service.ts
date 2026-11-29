import { apiClient } from "@/services/auth.service";

export type Portfolio = {
  _id: string;
  title: string;
  description: string;
  template: string;
  templateId?: string;
  slug?: string;
  publicUrl?: string;
  status: "DRAFT" | "PUBLISHED";
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  content?: Record<string, unknown>;
  design?: Record<string, unknown>;
  timingsMs?: Record<string, number>;
};

type Response<T> = { data: T };
type TimedResponse<T> = { data:T; meta?:{timingsMs?:Record<string,number>} };
type UploadSignature = {timestamp:number;signature:string;cloudName:string;apiKey:string;publicId:string};
export type UploadedAsset = { secureUrl:string; publicId:string; resourceType:string; format:string; bytes:number; width?:number; height?:number; version:number; signature:string; uploadId:string };
type UploadOptions = { uploadId:string; onProgress?:(percent:number)=>void };
const activeUploads = new Map<string, Promise<UploadedAsset>>();
const finishedUploads = new Map<string, UploadedAsset>();
let runningUploads = 0;
const uploadQueue: Array<() => void> = [];
const MAX_CONCURRENT_UPLOADS = 3;

function limited<T>(task:()=>Promise<T>):Promise<T>{return new Promise((resolve,reject)=>{const start=()=>{runningUploads++;task().then(resolve,reject).finally(()=>{runningUploads--;uploadQueue.shift()?.()})};if(runningUploads<MAX_CONCURRENT_UPLOADS)start();else uploadQueue.push(start)})}
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

export const portfolioService = {
  async list() { return (await apiClient.get<Response<{ portfolios: Portfolio[] }>>("/portfolios")).data.data.portfolios; },
  async create(input: Partial<Portfolio> & { title: string }, idempotencyKey?:string) { const response=(await apiClient.post<TimedResponse<{ portfolio: Portfolio }>>("/portfolios", input, { timeout:45_000, headers:idempotencyKey?{"Idempotency-Key":idempotencyKey}:undefined })).data;return {...response.data.portfolio,timingsMs:response.meta?.timingsMs}; },
  async get(id: string) { return (await apiClient.get<Response<{ portfolio: Portfolio }>>(`/portfolios/${id}`)).data.data.portfolio; },
  async update(id: string, input: Partial<Portfolio> & { title?: string }) { const response=(await apiClient.patch<TimedResponse<{ portfolio: Portfolio }>>(`/portfolios/${id}`, input,{timeout:45_000})).data;return {...response.data.portfolio,timingsMs:response.meta?.timingsMs}; },
  async remove(id: string) { await apiClient.delete(`/portfolios/${id}`); },
  async togglePublish(id: string) { return (await apiClient.patch<Response<{ portfolio: Portfolio }>>(`/portfolios/${id}/publish`)).data.data.portfolio; },
  async setStatus(id: string, status: "DRAFT" | "PUBLISHED") { return (await apiClient.patch<Response<{ portfolio: Portfolio }>>(`/portfolios/${id}/publish`, { status })).data.data.portfolio; },
  async upload(file: File, options:UploadOptions):Promise<UploadedAsset> {
    const {uploadId,onProgress}=options;const uploadStarted=performance.now();
    const done=finishedUploads.get(uploadId);if(done)return done;
    const active=activeUploads.get(uploadId);if(active)return active;
    const queuedAt=performance.now();const promise=limited(async()=>{
      const queueWaitMs=performance.now()-queuedAt;
      let signatureMs=0;let transferMs=0;let attempts=0;
      for(let attempt=0;attempt<3;attempt++){
        attempts=attempt+1;
        try{
          const signatureStarted=performance.now();let signature:UploadSignature;try{signature=(await apiClient.post<Response<UploadSignature>>("/portfolios/upload-signature",{uploadId},{timeout:15000})).data.data}catch(error){const hasResponse=Boolean(error&&typeof error==="object"&&"response" in error&&(error as {response?:unknown}).response);const status=error&&typeof error==="object"&&"response" in error?(error as {response?:{status?:number}}).response?.status:0;if(!hasResponse||(status??0)>=500)throw Object.assign(new Error("Could not reach the upload service."),{retryable:true});throw error}signatureMs+=performance.now()-signatureStarted;
          const body=new FormData();body.append("file",file);body.append("api_key",signature.apiKey);body.append("timestamp",String(signature.timestamp));body.append("public_id",signature.publicId);body.append("overwrite","true");body.append("signature",signature.signature);
          const transferStarted=performance.now();const asset=await new Promise<UploadedAsset>((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open("POST",`https://api.cloudinary.com/v1_1/${signature.cloudName}/auto/upload`);xhr.timeout=90000;xhr.ontimeout=()=>reject(Object.assign(new Error("Upload timed out. You can retry safely."),{retryable:true}));xhr.upload.onprogress=event=>{if(event.lengthComputable)onProgress?.(Math.round(event.loaded/event.total*100))};xhr.onerror=()=>reject(Object.assign(new Error("Network interrupted during upload."),{retryable:true}));xhr.onload=()=>{let result:any;try{result=JSON.parse(xhr.responseText)}catch{};if(xhr.status>=200&&xhr.status<300&&result?.secure_url&&result?.public_id&&result?.signature&&result?.version){resolve({secureUrl:result.secure_url,publicId:result.public_id,resourceType:result.resource_type??"image",format:result.format??"",bytes:result.bytes??file.size,width:result.width,height:result.height,version:result.version,signature:result.signature,uploadId});return}reject(Object.assign(new Error(result?.error?.message||"Cloudinary could not upload this file."),{retryable:xhr.status===0||xhr.status>=500}))};xhr.send(body)});transferMs+=performance.now()-transferStarted;
          console.info("portfolio.image-upload.timing",{uploadId,fileBytes:file.size,queueWaitMs:Number(queueWaitMs.toFixed(1)),signatureMs:Number(signatureMs.toFixed(1)),transferMs:Number(transferMs.toFixed(1)),totalMs:Number((performance.now()-uploadStarted).toFixed(1)),attempts});
          finishedUploads.set(uploadId,asset);return asset;
        }catch(error){if(attempt===2)console.warn("portfolio.image-upload.failed",{uploadId,fileBytes:file.size,attempts});const retryable=Boolean(error&&typeof error==="object"&&"retryable" in error&&(error as {retryable?:boolean}).retryable);if(!retryable||attempt===2)throw error;await wait(300*(attempt+1))}
      }
      throw new Error("Upload failed after retrying.");
    });
    activeUploads.set(uploadId,promise);try{return await promise}finally{activeUploads.delete(uploadId)}
  },
  errorMessage(error: unknown) {
    if (error && typeof error === "object" && "code" in error && ["ECONNABORTED", "ETIMEDOUT"].includes(String((error as {code?:unknown}).code))) return "The request timed out. Retry safely; publishing will not create a duplicate portfolio.";
    if (error && typeof error === "object" && "response" in error) {
      const response = (error as { response?: { data?: { error?: { message?: string } } } }).response;
      if (response?.data?.error?.message) return response.data.error.message;
    }
    return "We couldn’t load your portfolios. Please try again.";
  },
};
