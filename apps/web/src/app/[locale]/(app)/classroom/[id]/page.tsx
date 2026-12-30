'use client';
import { useParams } from 'next/navigation';
import { QueryState } from '@/components/ui/QueryState';
import { useClassDetail } from '@/features/classroom/api';
import { Classroom } from '@/features/classroom/Classroom';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const q = useClassDetail(id);
  return <QueryState query={q}>{() => <Classroom key={id} info={q.data!.class} />}</QueryState>;
}
