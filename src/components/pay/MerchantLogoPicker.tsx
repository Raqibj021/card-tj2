import { useState } from "react";
import { ImagePlus, Store, X } from "lucide-react";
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
 return <div className="flex items-center gap-3 rounded-xl border border-slate-400/25 p-3 min-w-0">
  <span className="flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 w-16 h-16 overflow-hidden">{value?<img src={value} alt="" className="w-full h-full object-contain p-1"/>:<Store size={27}/>}</span>
  <div className="min-w-0 flex-1 space-y-1"><b className="block text-sm">{tr("Логотип магазина (необязательно)","Логотипи мағоза (ихтиёрӣ)","Store logo (optional)")}</b><p className="text-xs opacity-75">{tr("Покупатели увидят его на странице оплаты NFC.","Харидорон онро дар саҳифаи пардохти NFC мебинанд.","Customers see it on the NFC payment page.")}</p>
   <div className="flex flex-wrap items-center gap-3"><label className="relative inline-flex items-center gap-1.5 rounded-lg border border-blue-500/35 px-2.5 py-2 text-xs font-semibold text-blue-600 focus-within:ring-2 focus-within:ring-blue-500 cursor-pointer"><ImagePlus size={15}/>{working?tr("Обработка…","Коркард…","Processing…"):value?tr("Заменить","Иваз кардан","Replace"):tr("Загрузить","Бор кардан","Upload")}<input aria-label={tr("Загрузить логотип","Бор кардани логотип","Upload logo")} type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled||working} className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void change(file);}}/></label>
   {value&&<button type="button" disabled={disabled||working} className="inline-flex items-center gap-1 text-xs text-rose-500" onClick={async()=>{setError("");setWorking(true);try{await onChange(null);}catch{setError(tr("Не удалось удалить","Нест нашуд","Could not remove"));}finally{setWorking(false);}}}><X size={14}/>{tr("Удалить","Нест кардан","Remove")}</button>}</div>
   {error&&<p role="alert" className="text-xs text-rose-500">{error}</p>}
  </div>
 </div>;
}
