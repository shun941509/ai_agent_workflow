/** Parse the record format used by document blocks. Strict mode rejects malformed quoted fields. */
export function parseCsv(text:string,strict=false,separator:','|'\t'=','):string[][] {
  const rows:string[][]=[],row:string[]=[];
  let field='',quoted=false,closed=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"' && quoted && text[i+1]==='"'){field+='"';i++;}
    else if(ch==='"'){
      if(strict&&!quoted&&(field||closed))throw new Error('CSV 따옴표는 항목의 시작에만 열 수 있습니다.');
      closed=quoted;
      quoted=!quoted;
    }
    else if(!quoted && ch===separator){row.push(field);field='';closed=false;}
    else if(!quoted && (ch==='\n'||ch==='\r')){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field);rows.push(row.splice(0));field='';closed=false;}
    else{
      if(strict&&closed)throw new Error(separator===',' ? 'CSV의 닫는 따옴표 뒤에는 쉼표나 줄바꿈이 필요합니다.' : 'TSV의 닫는 따옴표 뒤에는 탭이나 줄바꿈이 필요합니다.');
      field+=ch;
    }
  }
  if(quoted)throw new Error('CSV 따옴표가 닫혀 있지 않습니다.');
  if(!/[\r\n]$/.test(text)||!rows.length){row.push(field);rows.push(row);}
  return rows;
}
