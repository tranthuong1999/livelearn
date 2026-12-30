'use client';
import { Alert, Box, Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { TAG_CATEGORIES, type TagCategory, type TagView } from '@livelearn/shared';
import { ApiError, http } from '@/lib/http';

interface Props {
  tags: TagView[];
  filter: string[];
  onFilter: (ids: string[]) => void;
}

export function TagManager({ tags, filter, onFilter }: Props) {
  const t = useTranslations('admin');
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TagCategory>('skill');
  const [editing, setEditing] = useState<TagView | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] });
  const reset = () => {
    setName('');
    setEditing(null);
  };

  const save = useMutation({
    mutationFn: () =>
      http(editing ? `/admin/tags/${editing.id}` : '/admin/tags', {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({ name, category }),
      }),
    onSuccess: () => {
      reset();
      return refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => http(`/admin/tags/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      onFilter(filter.filter((f) => f !== id));
      reset();
      return refresh();
    },
  });
  const toggle = (id: string) =>
    onFilter(filter.includes(id) ? filter.filter((f) => f !== id) : [...filter, id]);

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>{t('tags')}</Typography>
      <Stack
        component="form"
        direction="row"
        spacing={1}
        sx={{ flexWrap: 'wrap', mb: 2 }}
        onSubmit={(e: React.FormEvent) => {
          e.preventDefault();
          if (name.trim()) save.mutate();
        }}
      >
        <TextField size="small" label={t('tagName')} value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 40 } }} />
        <TextField size="small" select label={t('category')} value={category} onChange={(e) => setCategory(e.target.value as TagCategory)} sx={{ minWidth: 140 }}>
          {TAG_CATEGORIES.map((c) => <MenuItem key={c} value={c}>{t(`categories.${c}`)}</MenuItem>)}
        </TextField>
        <Button type="submit" variant="contained" disabled={save.isPending}>{t(editing ? 'update' : 'addTag')}</Button>
        {editing && <Button onClick={reset}>{t('cancel')}</Button>}
        {editing && <Button color="error" onClick={() => window.confirm(t('confirmDelete', { name: editing.name })) && remove.mutate(editing.id)}>{t('delete')}</Button>}
      </Stack>
      {(save.isError || remove.isError) && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {save.error instanceof ApiError && save.error.code === 'TAG_EXISTS' ? t('exists') : t('failed')}
        </Alert>
      )}
      <Typography variant="body2" color="text.secondary" gutterBottom>{t('hint')}</Typography>
      {TAG_CATEGORIES.map((c) => (
        <Box key={c} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" sx={{ width: 100 }}>{t(`categories.${c}`)}</Typography>
          {tags.filter((tag) => tag.category === c).map((tag) => (
            <Chip
              key={tag.id}
              label={tag.name}
              color={filter.includes(tag.id) ? 'primary' : 'default'}
              onClick={() => toggle(tag.id)}
              // Biểu tượng bút: mở form sửa / xóa tag.
              onDelete={() => {
                setEditing(tag);
                setName(tag.name);
                setCategory(tag.category);
              }}
              deleteIcon={<span role="img" aria-label={`${t('edit')} ${tag.name}`}>✎</span>}
            />
          ))}
        </Box>
      ))}
    </Paper>
  );
}
