/** Vizora Pay logo. "white" for dark surfaces, "dark" for light ones, "auto" follows the site theme. */
export default function VizoraPayBrand({tone="white",className="h-8"}:{tone?:"white"|"dark"|"auto";className?:string}){
 const logo=(name:"white"|"dark",extra="")=><img src={`/brand/vizora-pay-${name}.webp`} alt="Vizora Pay" width={900} height={name==="white"?145:143} className={`w-auto max-w-full object-contain ${className} ${extra}`}/>;
 return tone==="auto"?<>{logo("dark","dark:hidden")}{logo("white","hidden dark:block")}</>:logo(tone);
}

/** The V sign alone, for menus. */
export function VizoraPayMark({size=18}:{size?:number|string}){
 return <img src="/brand/vizora-pay-mark.webp" alt="" style={{width:size,height:size}} className="shrink-0 object-contain"/>;
}
