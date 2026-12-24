/** Vizora Pay wordmark uses the original Vizora mark from the site's own brand library. */
export default function VizoraPayBrand({light=true}:{light?:boolean}){
 return <span className="inline-flex items-center gap-2.5" aria-label="Vizora Pay">
  <img src={light?"/brand/vizora-mark-white.png":"/brand/vizora-mark-clean.webp"} alt="" className="h-10 w-10 object-contain"/>
  <strong className={`text-2xl font-black tracking-tight ${light?"text-white":"text-[#071b35]"}`}>VIZORA</strong>
  <span className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-1.5 text-lg font-extrabold italic text-white">PAY</span>
 </span>;
}
