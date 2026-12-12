import { useState } from 'react';
import { useApp } from '@/app/store';
import { useResource } from '@/app/resources';
import { Button } from '@/components/ui/button';

interface Reply { id: string; author: string; content: string; replies?: Reply[] }
interface Review extends Reply { rating: string; replyCount?: number; reply_count?: number }
interface Evaluation { quality: number | null; reviewCount?: number; review_count?: number; reviews: Review[] }
interface Material { id: string; title: string; url: string; category?: string }

export const CREDIT_SOURCES: Record<string, string> = {
  transcript: '成绩记录', curriculum: '培养方案', catalog: '课程库', user: '本人确认',
};

function Replies({ items }: { items: Reply[] }) {
  return <ul className="ml-3 space-y-2 border-l border-line pl-3 text-sm">{items.map((item) => <li key={item.id}>
    <p className="break-words"><span className="text-muted-foreground">{item.author || '匿名'}：</span>{item.content}</p>
    {item.replies?.length ? <Replies items={item.replies} /> : null}
  </li>)}</ul>;
}

function ReviewItem({ review }: { review: Review }) {
  const { api, account } = useApp();
  const [open, setOpen] = useState(false);
  const thread = useResource<{ replies: Reply[] }>(api, open ? `/bingyan/courses/reviews/${encodeURIComponent(review.id)}` : null, account?.id);
  const count = review.replyCount ?? review.reply_count ?? 0;
  return <li className="space-y-2 py-2">
    <p className="text-sm"><strong>{review.author || '匿名'}</strong> · {review.rating}</p>
    <p className="whitespace-pre-wrap break-words text-sm">{review.content}</p>
    {count > 0 ? <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? '收起回复' : `查看 ${count} 条回复`}</Button> : null}
    {thread.loading ? <p role="status">正在读取回复…</p> : null}
    {thread.error ? <p role="alert">{thread.error} <Button size="sm" onClick={thread.reload}>重试</Button></p> : null}
    {thread.data ? <Replies items={thread.data.replies ?? []} /> : null}
  </li>;
}

function CourseEvaluation({ path }: { path: string }) {
  const { api, account } = useApp();
  const evaluation = useResource<Evaluation>(api, path, account?.id);
  if (evaluation.loading) return <p role="status">正在读取评价…</p>;
  if (evaluation.error) return <p role="alert">{evaluation.error} <Button size="sm" onClick={evaluation.reload}>重试</Button></p>;
  const result = evaluation.data;
  if (!result) return null;
  const reviews = result.reviews ?? [];
  if (!reviews.length) return <p className="text-sm text-muted-foreground">暂无相关课程评价</p>;
  return <div className="space-y-2">
    <p className="text-sm text-muted-foreground">{result.reviewCount ?? result.review_count ?? 0} 条评价
      {result.quality != null ? ` · 质量 ${result.quality.toFixed(2)}（1–3，越低越好）` : ''}</p>
    <ul className="divide-y">{reviews.map((review) => <ReviewItem key={review.id} review={review} />)}</ul>
  </div>;
}

/** 面板内容本身不带卡片：标题和关闭由 Sheet 提供，之前插在页面中段时结果出现在视口之外。 */
export function CourseResources({ id, mode }: { id: string; mode: 'materials' | 'evaluation' }) {
  const path = `/courses/${encodeURIComponent(id)}`;
  return mode === 'evaluation' ? <CourseEvaluation path={`${path}/evaluation`} /> : <CourseMaterials path={path} />;
}

function CourseMaterials({ path }: { path: string }) {
  const { api, account } = useApp();
  const [page, setPage] = useState(1);
  const materials = useResource<{ items: Material[]; hasMore: boolean }>(api, `${path}/materials?page=${page}`, account?.id);

  return <div className="space-y-3 text-sm">
    {materials.error ? <p role="alert">{materials.error} <Button size="sm" onClick={materials.reload}>重试</Button></p> : null}
    {materials.loading && !materials.data ? <p role="status">正在读取…</p> : null}
    {materials.data ? (materials.data.items.length ? <ul className="space-y-2">{materials.data.items.map((item) => <li key={item.id}>
      <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center wrap-anywhere underline">{item.title}</a>
      {item.category ? <span className="text-muted-foreground"> · {item.category}</span> : null}
    </li>)}</ul> : <p className="text-muted-foreground">暂无匹配资料</p>) : null}
    <div className="flex gap-2">
      <Button size="sm" variant="outline" disabled={page === 1 || materials.loading} onClick={() => setPage(page - 1)}>上一页</Button>
      <Button size="sm" variant="outline" disabled={!materials.data?.hasMore || materials.loading} onClick={() => setPage(page + 1)}>下一页</Button>
    </div>
  </div>;
}
