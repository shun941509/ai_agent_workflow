'use client';

import {useRef, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Grid} from '@astryxdesign/core/Grid';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {PresentationCard} from '../../../domain/data-presentation';

export type SourceGroup = {id:string; label:string; cards:PresentationCard[]};

interface Props {
  disabled:boolean;
  sample:boolean;
  onBusy:(busy:boolean) => void;
  onRead:(groups:SourceGroup[]) => void;
}

export function SourceInput({disabled, sample, onBusy, onRead}:Props) {
  const [files,setFiles] = useState<File[]>([]);
  const [pasted,setPasted] = useState('');
  const [url,setUrl] = useState('');
  const [errors,setErrors] = useState<string[]>([]);
  const [reading,setReading] = useState(false);
  const nextSource = useRef(1);

  async function readSources() {
    if (disabled || reading) return;
    setReading(true);
    onBusy(true);
    setErrors([]);
    try {
      const {readPresentationFile,readPresentationText,readPresentationUrl} = await import('../../../domain/data-presentation-sources');
      const inputs = files.map(file => ({label:file.name, read:() => readPresentationFile(file)}));
      const address = url.trim();
      if (address) inputs.push({label:address,read:() => readPresentationUrl(address)});
      if (pasted.trim()) {
        const label = '붙여넣은 자료 ' + (nextSource.current + inputs.length);
        inputs.push({label,read:async () => readPresentationText(pasted,label)});
      }
      const groups:SourceGroup[] = [];
      const failures:string[] = [];
      const failedInputs = new Set<number>();
      for (const [index,input] of inputs.entries()) {
        try {
          const cards = await input.read();
          if (!cards.length) throw new Error('발표에 쓸 내용을 찾지 못했습니다.');
          const id = 'source-' + nextSource.current++;
          groups.push({id,label:input.label,cards:cards.map((card,i) => ({...card,id:id+'-'+i}))});
        } catch (error) {
          failedInputs.add(index);
          failures.push(input.label + ' · ' + (error instanceof Error ? error.message : '자료를 읽을 수 없습니다.'));
        }
      }
      if (groups.length) {
        onRead(groups);
        setFiles(files.filter((_,i) => failedInputs.has(i)));
        if (address && !failedInputs.has(files.length)) setUrl('');
        if (pasted.trim() && !failedInputs.has(inputs.length-1)) setPasted('');
      }
      setErrors(failures);
    } catch (error) {
      setErrors([error instanceof Error ? error.message : '자료 읽기를 시작할 수 없습니다.']);
    } finally {
      setReading(false);
      onBusy(false);
    }
  }

  return <details>
    <summary>내 자료 가져오기</summary>
    <VStack gap={3} paddingBlock={3}>
      <Text color="secondary">{sample ? '처음 가져온 자료가 가상 예제의 구성안을 대체합니다.' : '자료를 더 가져오면 현재 구성안의 마지막에 추가됩니다.'}</Text>
      <Grid columns={{minWidth:290,max:2}} gap={4}>
        <VStack gap={3}>
          <FileInput label="원자료 파일" value={files} isMultiple placeholder="파일 선택" isDisabled={disabled}
            description="Excel·PowerPoint·CSV·JSON·HTML·SQL 덤프·텍스트 등"
            onChange={next => setFiles(Array.isArray(next) ? next : next ? [next] : [])}/>
          <TextInput label="웹 주소" type="url" placeholder="https://…" value={url} onChange={setUrl} isDisabled={disabled}/>
        </VStack>
        <TextArea label="표 또는 본문 붙여넣기" placeholder="SQL 조회 결과나 웹에서 복사한 표와 본문을 넣으세요."
          rows={5} value={pasted} onChange={setPasted} isDisabled={disabled}/>
      </Grid>
      <HStack><Button label="자료 읽기" isLoading={reading} isDisabled={disabled || !(files.length || url.trim() || pasted.trim())}
        onClick={readSources}/></HStack>
      {errors.length > 0 && <section role="alert">{errors.map((error,i) => <Text key={i}>{error}</Text>)}</section>}
    </VStack>
  </details>;
}
