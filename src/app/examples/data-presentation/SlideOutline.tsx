'use client';

import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack,VStack} from '@astryxdesign/core/Stack';
import {Table,TableBody,TableCell,TableHeader,TableHeaderCell,TableRow} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import type {PresentationCard} from '../../../domain/data-presentation';
import type {SlideTextField} from '../../../domain/data-presentation-text';
import {SlideTextEditor} from './SlideTextEditor';

interface Props {
  cards:PresentationCard[];
  busy:boolean;
  move:(index:number,direction:-1|1) => void;
  edit:(id:string,field:SlideTextField,value:string) => void;
}

const chartTypes = {bar:'가로 막대',column:'세로 막대',line:'꺾은선',stack:'누적 막대',area:'영역',doughnut:'도넛'};

function visuals(card:PresentationCard) {
  if (card.report) {
    return [...card.report.charts.map(chart => chart.title+' ('+chartTypes[chart.kind]+')'), '상세 비교표'].join(' · ');
  }
  return card.table ? '데이터 표' : '원문 인용';
}

export function SlideOutline({cards,busy,move,edit}:Props) {
  return <Table aria-label="슬라이드 구성안" textOverflow="wrap" verticalAlign="top" dividers="rows">
    <TableHeader><TableRow>
      <TableHeaderCell scope="col" style={{width:'4rem'}}>장</TableHeaderCell>
      <TableHeaderCell scope="col" style={{width:'35%'}}>제목 · 핵심 메시지</TableHeaderCell>
      <TableHeaderCell scope="col">근거 · 출처</TableHeaderCell>
      <TableHeaderCell scope="col" style={{width:'7rem'}}>순서 변경</TableHeaderCell>
    </TableRow></TableHeader>
    <TableBody>{cards.map((card,index) => <TableRow key={card.id}>
      <TableCell><Text weight="bold">{String(index+2).padStart(2,'0')}</Text></TableCell>
      <TableCell><VStack gap={1}><Text weight="bold">{card.title.trim() ? card.title : '제목 입력 필요'}</Text>
        {card.message && card.message!==card.title && <Text color="secondary" style={{whiteSpace:'pre-line'}}>{card.message}</Text>}
        <SlideTextEditor slideNumber={index+2} title={card.title} message={card.message}
          isDisabled={busy} onEdit={(field,value) => edit(card.id,field,value)}/>
      </VStack></TableCell>
      <TableCell><VStack gap={1}><Text>{card.evidence}</Text>
        <Text color="secondary" type="supporting">출처 · {card.source}</Text>
        <Text color="secondary" type="supporting">{visuals(card)}</Text></VStack></TableCell>
      <TableCell><HStack gap={1}>
        <Button id={'up-'+card.id} label={(card.title.trim() || `${index+2}장`)+' 위로'} tooltip="한 장 위로" isIconOnly size="sm"
          icon={<Icon icon="arrowUp"/>} isDisabled={busy || index===0} onClick={() => move(index,-1)}/>
        <Button id={'down-'+card.id} label={(card.title.trim() || `${index+2}장`)+' 아래로'} tooltip="한 장 아래로" isIconOnly size="sm"
          icon={<Icon icon="arrowDown"/>} isDisabled={busy || index===cards.length-1} onClick={() => move(index,1)}/>
      </HStack></TableCell>
    </TableRow>)}</TableBody>
  </Table>;
}
