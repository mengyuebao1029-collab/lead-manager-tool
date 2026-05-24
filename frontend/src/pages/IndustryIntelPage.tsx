import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, type IntelBoardColumn, type IntelBoardItem } from '../api';
import { useAuth } from '../context/AuthContext';

function IntelCard({ item }: { item: IntelBoardItem }) {
  return (
    <a href={item.url} target="_blank" rel="noreferrer" className="intel-card intel-card-link">
      <h3>{item.title}</h3>
      <p>{item.summary}</p>
      <footer>
        <time>{item.date}</time>
        <span className="intel-source">{item.source || '官方来源'}</span>
      </footer>
      <span className="intel-open-hint">在新标签页打开 →</span>
    </a>
  );
}

function SectionLabel({ text, visible }: { text: string; visible: boolean }) {
  return (
    <p
      className={
        visible
          ? 'intel-board-section-label intel-board-section-label--lead'
          : 'intel-board-section-label intel-board-section-label--spacer'
      }
      aria-hidden={!visible}
    >
      {text}
    </p>
  );
}

function IntelColumn({
  column,
  showSectionLabels,
}: {
  column: IntelBoardColumn;
  showSectionLabels: boolean;
}) {
  const activity = column.items.filter((i) => i.type === '展会' || i.type === '峰会');
  const media = column.items.filter((i) => i.type === '媒体');
  const policy = column.items.filter((i) => i.type === '政策');

  return (
    <div className="intel-board-column">
      <h2 className="intel-board-column-title">{column.industry}</h2>
      <SectionLabel text="行业活动 · 展会 / 峰会" visible={showSectionLabels} />
      {activity.map((item) => (
        <IntelCard key={item.id} item={item} />
      ))}
      <SectionLabel text="媒体新闻" visible={showSectionLabels} />
      {media.map((item) => (
        <IntelCard key={item.id} item={item} />
      ))}
      <SectionLabel text="行业政策" visible={showSectionLabels} />
      {policy.map((item) => (
        <IntelCard key={item.id} item={item} />
      ))}
    </div>
  );
}

export default function IndustryIntelPage() {
  const { user } = useAuth();
  const [board, setBoard] = useState<Awaited<ReturnType<typeof api.intelBoard>> | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const gridRef = useRef<HTMLElement>(null);

  const equalizeCardHeights = useCallback(() => {
    const root = gridRef.current;
    if (!root) return;
    const cards = root.querySelectorAll<HTMLElement>('.intel-card');
    cards.forEach((el) => {
      el.style.minHeight = '';
    });
    let max = 0;
    cards.forEach((el) => {
      max = Math.max(max, el.getBoundingClientRect().height);
    });
    if (max > 0) {
      const height = `${Math.ceil(max)}px`;
      cards.forEach((el) => {
        el.style.minHeight = height;
      });
    }
  }, []);

  const load = useCallback(() => {
    if (!user) return;
    api.intelBoard().then(setBoard);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  useLayoutEffect(() => {
    if (!board) return;
    equalizeCardHeights();
  }, [board, equalizeCardHeights]);

  useEffect(() => {
    const root = gridRef.current;
    if (!root) return;
    const observer = new ResizeObserver(() => equalizeCardHeights());
    observer.observe(root);
    window.addEventListener('resize', equalizeCardHeights);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', equalizeCardHeights);
    };
  }, [board, equalizeCardHeights]);

  const handleRefresh = async () => {
    if (!user || refreshing) return;
    setRefreshing(true);
    try {
      const next = await api.intelRefresh();
      setBoard(next);
    } finally {
      setRefreshing(false);
    }
  };

  if (!board) return <div className="loading">加载行业资讯...</div>;

  return (
    <div className="hub-page intel-board-page">
      <header className="hub-header">
        <div>
          <h1>行业资讯台</h1>
          <p>
            四大重点行业资讯 · 更新于 {board.refreshed_at}
          </p>
        </div>
      </header>

      <section ref={gridRef} className="intel-board-grid">
        {board.columns.map((col, index) => (
          <IntelColumn key={col.industry} column={col} showSectionLabels={index === 0} />
        ))}
      </section>

      <footer className="intel-board-footer">
        <button
          type="button"
          className="btn-intel-refresh"
          disabled={refreshing}
          onClick={handleRefresh}
        >
          {refreshing ? '正在刷新资讯...' : '刷新更多资讯'}
        </button>
      </footer>
    </div>
  );
}
