// V1 uses per-account model authorization exclusively through /api/workspace/.
function retired(){
  return Response.json({error:"请使用学习空间中的个人授权。"},{status:410});
}
export {retired as GET,retired as POST};
