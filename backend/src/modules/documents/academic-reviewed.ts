// Recalculate from saved corrected rows; never carry machine totals across edits.
const numbers: Record<string,number> = {ZERO:0,ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5,SIX:6,SEVEN:7,EIGHT:8,NINE:9,TEN:10,ELEVEN:11,TWELVE:12,THIRTEEN:13,FOURTEEN:14,FIFTEEN:15,SIXTEEN:16,SEVENTEEN:17,EIGHTEEN:18,NINETEEN:19,TWENTY:20,THIRTY:30,FORTY:40,FIFTY:50,SIXTY:60,SEVENTY:70,EIGHTY:80,NINETY:90};
export function academicWords(value: unknown): number | null {
  const tokens=String(value??'').toUpperCase().match(/[A-Z]+/g);
  if(!tokens?.length || tokens.some(word=>!Object.hasOwn(numbers,word)&&!['AND','HUNDRED','THOUSAND'].includes(word)))return null;
  let total=0,current=0;
  for(const word of tokens){if(word==='AND')continue;if(word==='HUNDRED')current=Math.max(1,current)*100;else if(word==='THOUSAND'){total+=Math.max(1,current)*1000;current=0;}else current+=numbers[word];}
  return total+current;
}
const integer=(value: unknown)=>/^\d{1,4}$/.test(String(value??'').trim())?Number(value):null;
export function recalculateAcademic(data:any) {
  const tables=(data.tables||[]).filter((table:any)=>table.tableType==='academic-subjects');
  if(!tables.length)return data;
  data.findings=(data.findings||[]).filter((finding:any)=>!['academic.components','academic.words','academic.unique-code','academic.maximum-basis'].includes(finding.ruleId));
  for(const table of tables){
    let valid=!table.alignmentRejected,totalSum=0,maximumSum=0,allMaximums=Boolean(table.maximumBasis);
    const codes=new Set();
    for(const [index,row] of table.rows.entries()){
      const cells=row.cells,[theory,internal,total,maximum]=[2,3,4,7].map(column=>integer(cells[column]));
      const checks=[['components',theory!==null&&internal!==null&&total!==null&&theory+internal===total],['words',total!==null&&academicWords(cells[5])===total],['unique-code',!codes.has(cells[0])]] as const;
      codes.add(cells[0]);row.academicChecks=checks.map(([rule,pass])=>({rule,outcome:pass?'PASS':'REVIEW_REQUIRED'}));
      for(const [rule,pass] of checks)if(!pass){valid=false;data.findings.push({ruleId:'academic.'+rule,ruleVersion:'1',field:null,severity:'REVIEW_REQUIRED',message:`Row ${index+1}: corrected academic ${rule} requires comparison with the original.`,source:row.source});}
      totalSum+=total??0;
      if(maximum===null||maximum<=0||total===null||total>maximum)allMaximums=false;else maximumSum+=maximum;
    }
    const obtained=valid?totalSum:null,maximum=valid&&allMaximums?maximumSum:null;
    table.calculation={...table.calculation,obtained,maximum,percentage:maximum&&obtained!==null?(obtained*100/maximum).toFixed(2):null,rowCount:table.rows.length,origin:'calculated',requiresReview:true};
    if(maximum===null)data.findings.push({ruleId:'academic.maximum-basis',ruleVersion:'1',field:null,severity:'REVIEW_REQUIRED',message:'No complete supported maximum-mark basis: percentage is withheld. Do not assume 100 marks per subject.'});
  }
  if(tables.length===1){
    for(const [key,name] of [['obtainedMarks','obtained'],['maximumMarks','maximum'],['percentage','percentage']]){
      const field=data.fields.find((field:any)=>field.key===key);
      if(field?.origin==='calculated')field.normalized=tables[0].calculation[name]===null?null:String(tables[0].calculation[name]);
    }
  }
  return data;
}
