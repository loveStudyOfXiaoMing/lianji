import { useEffect, useState } from 'react';
import { areaStyle } from '../constants';
import { getExerciseGuide, type ExerciseGuide } from '../lib/exerciseGuides';
import { ExerciseImages, PoseCredit } from './ExerciseImages';
import { Sheet } from './Sheet';

interface ExerciseGuideSheetProps {
  /** 动作中文名（或动作 ID）；null 表示关闭。 */
  name: string | null;
  onClose: () => void;
}

export function ExerciseGuideSheet({ name, onClose }: ExerciseGuideSheetProps) {
  const show = name !== null;
  const [guide, setGuide] = useState<ExerciseGuide | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (name === null) {
      setGuide(null);
      setLoading(false);
      return;
    }
    let alive = true;
    setGuide(null);
    setLoading(true);
    getExerciseGuide(name)
      .then((result) => {
        if (alive) setGuide(result);
      })
      .catch(() => {
        if (alive) setGuide(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [name]);

  return (
    <Sheet
      open={show}
      onClose={onClose}
      eyebrow="动作说明"
      title={guide?.name ?? '动作说明'}
      size="tall"
    >
      {loading ? (
        <div className="guide-empty">
          <p>正在加载动作说明…</p>
        </div>
      ) : guide ? (
        <>
          <ExerciseImages key={guide.id} guide={guide} detail />
          <div className="guide-head">
            <span
              className="guide-area-chip"
              style={{ background: areaStyle(guide.area).soft, color: areaStyle(guide.area).ink }}
            >
              {areaStyle(guide.area).label}
            </span>
            <span className="guide-equipment">{guide.equipment}</span>
          </div>
          <p className="guide-english">{guide.englishName}</p>
          <div className="guide-facts">
            <div>
              <small>目标肌群</small>
              <strong>{guide.target}</strong>
            </div>
            {guide.secondary.length > 0 && (
              <div>
                <small>辅助肌群</small>
                <strong>{guide.secondary.join('、')}</strong>
              </div>
            )}
          </div>
          <div className="guide-steps-heading">
            <span>动作步骤</span>
            <small>{guide.steps.length} 步</small>
          </div>
          <ol className="guide-steps">
            {guide.steps.map((step, index) => (
              <li key={index}>
                <span className="guide-step-number">{String(index + 1).padStart(2, '0')}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
          {guide.id.startsWith('oe-') ? <p className="guide-source">动作说明与图解来自 <PoseCredit />，已整理名称与分类。</p> : <p className="guide-source">
            动作说明文本来自{' '}
            <a href="https://github.com/hasaneyldrm/exercises-dataset" target="_blank" rel="noreferrer">
              exercises-dataset（MIT）
            </a>
            ，中文为数据集内置译文。仅供动作参考，训练时如有不适请停下。
          </p>}
        </>
      ) : (
        <div className="guide-empty">
          <p>这个动作暂时没有步骤说明。</p>
          <small>自定义名称可以自己保留；从动作库里选标准动作，就会带上中文说明。</small>
        </div>
      )}
    </Sheet>
  );
}
