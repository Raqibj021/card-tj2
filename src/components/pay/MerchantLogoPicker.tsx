import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { useApp } from "../../context/AppContext";

/** Decode and re-encode raster logos: preserve proportions/transparency, discard metadata. */
async function prepareLogo(file:File):Promise<string>{
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size===0||file.size>5*1024*1024)throw new Error("format");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)throw new Error("format");
  for(const size of [320,256,192]){
   const scale=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext("2d");if(!ctx)throw new Error("format");
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL("image/webp",.88);
   if(data.length<=140000&&/^data:image\/(png|webp|jpeg);base64,/.test(data))return data;
  }
  throw new Error("format");
 }finally{URL.revokeObjectURL(url);}
}
export default function MerchantLogoPicker({value,onChange,disabled=false}:{value:string|null;onChange:(logo:string|null)=>void|Promise<void>;disabled?:boolean}){
 const {language}=useApp();
 const tr=(r:string,t:string,e:string)=>language==="ru"?r:language==="tj"?t:e;
 const [working,setWorking]=useState(false),[error,setError]=useState("");
 const change=async(file:File)=>{setWorking(true);setError("");try{await onChange(await prepareLogo(file));}catch{setError(tr("Не удалось добавить логотип. Выберите JPG, PNG или WebP до 5 МБ и попробуйте снова.","Логотип илова нашуд. JPG, PNG ё WebP то 5 МБ интихоб кунед.","Could not add the logo. Choose JPG, PNG or WebP up to 5 MB and retry."));}finally{setWorking(false);}};
 return <div className="pay-logo-picker">
  <label className="pay-logo-row">
   <span className="pay-logo-preview">{value?<img src={value} alt=""/>:<ImagePlus size={21}/>}</span>
   <span className="pay-logo-title"><b>{tr("Логотип магазина","Логотипи мағоза","Store logo")}</b><small>{working?tr("Обработка…","Коркард…","Processing…"):value?tr("Нажмите для замены","Барои иваз пахш кунед","Tap to replace"):tr("PNG · JPG · WebP","PNG · JPG · WebP","PNG · JPG · WebP")}</small></span>
   <span className="pay-logo-action">{value?tr("Заменить","Иваз","Replace"):tr("Добавить","Илова","Add")}</span>
   <input aria-label={tr("Загрузить логотип","Бор кардани логотип","Upload logo")} type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled||working} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void change(file);}}/>
  </label>
  {value&&<button type="button" className="pay-logo-remove" aria-label={tr("Удалить логотип","Нест кардани логотип","Remove logo")} disabled={disabled||working} onClick={async()=>{setError("");setWorking(true);try{await onChange(null);}catch{setError(tr("Не удалось удалить","Нест нашуд","Could not remove"));}finally{setWorking(false);}}}><X size={17}/></button>}
  {error&&<p role="alert" className="text-xs text-rose-500">{error}</p>}
 </div>;
}
