export function h(tag,attrs={},...children) {
 const node=document.createElement(tag);
 for(const [k,v] of Object.entries(attrs)) {
  if(k.startsWith('on'))node.addEventListener(k.slice(2).toLowerCase(),v);
  else if(k==='class')node.className=v;
  else if(k==='checked'||k==='disabled'||k==='selected')node[k]=!!v;
  else if(k==='value')node.value=v;
  else if(v!==null&&v!==undefined)node.setAttribute(k,String(v));
 }
 for(const child of children.flat(Infinity))if(child!==null&&child!==undefined&&child!==false)node.append(child instanceof Node?child:document.createTextNode(String(child)));
 return node;
}
export const button=(text,fn,cls='',attrs={})=>h('button',{type:'button',class:cls,onClick:fn,...attrs},text);
export const card=(...children)=>h('section',{class:'card'},...children);
export function field(label,name,type='text',value='',extra={}) {const input=h(type==='textarea'?'textarea':'input',{id:name,name,...(type==='textarea'?{}:{type}),...extra,value});return h('div',{},h('label',{for:name},label),input);}
export function select(label,name,options,value) {return h('div',{},h('label',{for:name},label),h('select',{id:name,name},options.map(([v,t])=>h('option',{value:v,selected:v===value},t))));}
