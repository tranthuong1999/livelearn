'use client';
import {
  Alert, Button, Checkbox, Chip, MenuItem, Pagination, Paper, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { SKILLS, type AdminLesson, type TagView } from '@livelearn/shared';
import { http } from '@/lib/http';

interface Props {
  tags: TagView[];
  filter: string[];
  page: number;
  onPage: (p: number) => void;
}

export function LessonTable({ tags, filter, page, onPage }: Props) {
  const t = useTranslations();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [skill, setSkill] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkTag, setBulkTag] = useState('');
  const params = new URLSearchParams({ tags: filter.join(','), q: search, skill, page: String(page) }).toString();
  const q = useQuery({
    queryKey: ['admin', 'lessons', params],
    queryFn: () => http<{ lessons: AdminLesson[]; total: number; pageSize: number }>(`/admin/lessons?${params}`),
    placeholderData: keepPreviousData,
  });
  const bulk = useMutation({
    mutationFn: (action: 'add' | 'remove') =>
      http('/admin/lessons/tags', {
        method: 'POST',
        body: JSON.stringify({ lessonIds: [...picked], [action]: [bulkTag] }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'lessons'] }),
  });

  const rows = q.data?.lessons ?? [];
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / q.data.pageSize)) : 1;
  const allPicked = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const pick = (ids: string[], on: boolean) =>
    setPicked((s) => {
      const next = new Set(s);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  return (
    <Paper sx={{ p: 2 }}>
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', mb: 2, alignItems: 'center' }}>
        <TextField size="small" label={t('admin.search')} value={search} onChange={(e) => { setSearch(e.target.value); onPage(1); }} />
        <TextField size="small" select label={t('teacher.skill')} value={skill} onChange={(e) => { setSkill(e.target.value); onPage(1); }} sx={{ minWidth: 140 }}>
          <MenuItem value="">{t('admin.all')}</MenuItem>
          {SKILLS.map((s) => <MenuItem key={s} value={s}>{t(`skills.${s}`)}</MenuItem>)}
        </TextField>
        <Typography sx={{ flex: 1 }} variant="body2">{t('admin.total', { total: q.data?.total ?? 0, picked: picked.size })}</Typography>
        <TextField size="small" select label={t('admin.bulkTag')} value={bulkTag} onChange={(e) => setBulkTag(e.target.value)} sx={{ minWidth: 160 }}>
          {tags.map((tag) => <MenuItem key={tag.id} value={tag.id}>{tag.name}</MenuItem>)}
        </TextField>
        <Button variant="contained" disabled={!picked.size || !bulkTag || bulk.isPending} onClick={() => bulk.mutate('add')}>{t('admin.apply')}</Button>
        <Button disabled={!picked.size || !bulkTag || bulk.isPending} onClick={() => bulk.mutate('remove')}>{t('admin.removeTag')}</Button>
      </Stack>
      {(q.isError || bulk.isError) && <Alert severity="error">{t('common.error')}</Alert>}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox checked={allPicked} slotProps={{ input: { 'aria-label': t('admin.selectPage') } }} onChange={(e) => pick(rows.map((r) => r.id), e.target.checked)} />
              </TableCell>
              <TableCell>{t('teacher.lessonTitle')}</TableCell>
              <TableCell>{t('dash.course')}</TableCell>
              <TableCell>{t('teacher.skill')}</TableCell>
              <TableCell>{t('admin.tags')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} hover selected={picked.has(r.id)}>
                <TableCell padding="checkbox">
                  <Checkbox checked={picked.has(r.id)} slotProps={{ input: { 'aria-label': r.title } }} onChange={(e) => pick([r.id], e.target.checked)} />
                </TableCell>
                <TableCell>{r.title}</TableCell>
                <TableCell>{r.courseTitle}</TableCell>
                <TableCell>{t(`skills.${r.skill}`)}</TableCell>
                <TableCell>
                  {r.tagIds.map((id) => {
                    const tag = tags.find((x) => x.id === id);
                    return tag && <Chip key={id} size="small" label={tag.name} sx={{ mr: 0.5 }} />;
                  })}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Pagination sx={{ mt: 2 }} count={pages} page={page} onChange={(_, p) => onPage(p)} />
    </Paper>
  );
}
