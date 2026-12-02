'use client';

import {useState} from 'react';
import {VStack} from '@astryxdesign/core/Stack';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {PresentationCard} from '../../../domain/data-presentation';
import type {SlideTextField} from '../../../domain/data-presentation-text';

interface Props extends Pick<PresentationCard,SlideTextField> {
  slideNumber:number;
  isDisabled:boolean;
  onEdit:(field:SlideTextField,value:string) => void;
}

export function SlideTextEditor({slideNumber,title,message,isDisabled,onEdit}:Props) {
  const [expanded,setExpanded] = useState(false);
  return <details aria-label={`${slideNumber}장 편집`} onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary aria-label={`${slideNumber}장 내용 편집`}>내용 편집</summary>
    {expanded && <VStack gap={2} paddingBlock={2}>
      <TextInput label="장 제목" value={title} width="100%" isRequired isDisabled={isDisabled}
        status={title.trim() ? undefined : {type:'error',message:'장 제목을 입력하세요.'}}
        onChange={value => onEdit('title',value)}/>
      <TextArea label="핵심 메시지" value={message} width="100%" rows={2} isDisabled={isDisabled}
        onChange={value => onEdit('message',value)}/>
    </VStack>}
  </details>;
}
