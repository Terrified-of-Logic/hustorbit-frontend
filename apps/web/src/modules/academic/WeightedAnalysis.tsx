import { SectionCard } from '@/components/common';

const CLAUSE_NUMBER = /^(?:[一二三四五六七八九十百]+[、，,.]\s*)+/;

/** 细则条款自带「三、」「五、六，」这类编号，展示时去掉。 */
function clauseTitle(section: string) {
  return section.replace(CLAUSE_NUMBER, '').trim() || section;
}

/** 推免细则里的条款摘要；学业页和推免认定页共用。 */
export function WeightedAnalysisCard({
  subtitle,
  clauses,
}: {
  subtitle?: string;
  clauses: { section?: string; summary?: string; sourceUrl?: string }[];
}) {
  return (
    <SectionCard title="加权分析" description={subtitle} accent="academic">
      <div>
        {clauses.length ? <div>
          <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{clauses.map((clause, index) => <li key={index} className="border-t border-line/60 pt-2">
            <h4 className="text-base font-medium">
              {clause.sourceUrl
                ? <a className="underline underline-offset-4" href={clause.sourceUrl} target="_blank" rel="noreferrer">{clauseTitle(clause.section ?? '细则原文')}</a>
                : clauseTitle(clause.section ?? '')}
            </h4>
            {clause.summary ? <p className="mt-1 text-sm leading-6 text-ink-2">{clause.summary}</p> : null}
          </li>)}</ul>
        </div> : <p className="text-base text-ink-2">暂无适用条款</p>}
      </div>
    </SectionCard>
  );
}
