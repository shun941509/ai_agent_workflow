import {mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {buildManagementReport, sampleReportRows} from '../src/domain/management-report-data';
import {managementPresenterGuide} from '../src/domain/management-report-guide';
import {createReportWorkbook} from '../src/domain/management-report-workbook';
import {renderManagementPptx} from '../src/server/management-report-pptx';

const output = new URL('../public/report-examples/management/',import.meta.url);
const rows = sampleReportRows();
const slides = buildManagementReport(rows);
if (slides.length !== 26) throw new Error('보고 주제 26개를 확인하세요.');
await mkdir(output,{recursive:true});
for (const [name,bytes] of [
  ['source.xlsx',await createReportWorkbook(rows)],
  ['sample.pptx',await renderManagementPptx(slides)],
  ['blank.pptx',await renderManagementPptx(slides,true)],
  ['presenter.html',managementPresenterGuide(slides)],
] as const) await writeFile(new URL(name,output),bytes);
console.log(slides.length + '장과 원본 자료를 만들었습니다. ' + fileURLToPath(output));
