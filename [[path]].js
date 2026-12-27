export async function onRequestPost({ request, env }) {
  try {
    if (!env.GAS_URL || !env.API_SECRET) return Response.json({ok:false,message:"Cloudflare environment variables are missing."},{status:500});
    const incoming = await request.json();
    const upstream = await fetch(env.GAS_URL, {method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({...incoming,secret:env.API_SECRET}),redirect:"follow"});
    const body = await upstream.text();
    return new Response(body,{status:200,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Access-Control-Allow-Origin":"*"}});
  } catch (e) { return Response.json({ok:false,message:"API connection failed."},{status:502}); }
}
export async function onRequestOptions(){return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}});}
