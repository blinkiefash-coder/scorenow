function e(e,t,n){let r=new AbortController,i=!1,a=0,o,s=()=>{i=!0,clearTimeout(o),r.abort()},c=e=>{let t=`message`,r=[];for(let n of e.split(`
`))n.startsWith(`event:`)?t=n.slice(6).trim():n.startsWith(`data:`)&&r.push(n.slice(5).trim());if(!r.length)return;let i=JSON.parse(r.join(`
`));t===`snapshot`?n.onSnapshot(i):t===`error`?n.onError(i.message||`Live update failed.`):t===`expired`&&(s(),n.onExpired())},l=async()=>{try{let o=await fetch(e,{headers:{Authorization:`Bearer ${t}`,Accept:`text/event-stream`},signal:r.signal});if(o.status===401||o.status===403){s(),n.onExpired();return}if(!o.ok||!o.body)throw Error(`Live updates are unavailable.`);a=0;let l=o.body.getReader(),u=new TextDecoder,d=``;for(;!i;){let{value:e,done:t}=await l.read();if(t)break;d+=u.decode(e,{stream:!0});let n=d.indexOf(`

`);for(;n!==-1;)c(d.slice(0,n)),d=d.slice(n+2),n=d.indexOf(`

`)}}catch{if(i)return;n.onError(`Live updates paused. Reconnecting…`)}i||(a+=1,o=setTimeout(()=>void l(),Math.min(3e4,1e3*2**a)))};return l(),s}export{e as t};