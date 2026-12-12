import { BoardApp } from '@/app/board-app';
import { findMember } from '@/lib/board-data';

export default async function Board({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string; adviser?: string }>;
}) {
  const { sample, adviser } = await searchParams;
  return (
    <BoardApp
      sample={sample === 'pricing'}
      adviser={
        typeof adviser === 'string' ? findMember(adviser)?.id : undefined
      }
    />
  );
}
