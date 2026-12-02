import {buildManagementReport,sampleReportRows} from '../../../../domain/management-report-data';
import {renderManagementPptx} from '../../../../server/management-report-pptx';

export const dynamic = 'force-static';

export async function GET() {
  const slides = buildManagementReport(sampleReportRows());
  const bytes = await renderManagementPptx(slides,true,{includeNotes:false});
  return new Response(bytes,{headers:{
    'Content-Type':'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'Content-Disposition':'attachment; filename="blank.pptx"',
  }});
}
