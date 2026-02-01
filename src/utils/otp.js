function generateOtp(len=6){let o='';for(let i=0;i<len;i++)o+=Math.floor(Math.random()*10);return o;}module.exports={generateOtp};
