import { ArrowUpRight, CloudOff, RefreshCcw, ShieldCheck } from 'lucide-react';
import { AnimatedOrb, BrandMark } from './Brand';
import { areaStyle } from '../constants';

export function Welcome({ onEnter }: { onEnter: () => void }) {
  const cycle = [
    { label: '胸', area: 'chest' as const },
    { label: '背', area: 'back' as const },
    { label: '肩', area: 'shoulders' as const },
    { label: '腿', area: 'legs' as const },
    { label: '休', area: 'other' as const },
  ];
  return (
    <div className="welcome-screen">
      <div className="welcome-noise" aria-hidden="true" />
      <div className="welcome-inner">
        <div className="welcome-top">
          <div className="welcome-brand">
            <BrandMark size={40} />
            <span>练迹<small>LIANJI</small></span>
          </div>
          <span className="welcome-tag">TRAIN · RECORD · REPEAT</span>
        </div>

        <div className="welcome-hero">
          <div className="welcome-copy">
            <p className="eyebrow">YOUR TRAINING, IN RHYTHM</p>
            <h1>
              你的训练，
              <br />
              <em>有自己的节奏。</em>
            </h1>
            <p className="welcome-lead">
              胸、背、肩、腿、休，按你的节奏循环。临时有事请个假，后面的安排会自动跟上。
            </p>
          </div>
          <div className="welcome-visual" aria-hidden="true">
            <AnimatedOrb />
            <div className="welcome-visual-label"><span>今日</span><strong>按节奏来</strong></div>
            <div className="welcome-visual-chip"><i />本地记录 · 离线可用</div>
          </div>
        </div>

        <div className="welcome-cycle" aria-label="推荐周期：胸 背 肩 腿 休">
          {cycle.map((item, index) => {
            const style = areaStyle(item.area);
            return (
              <span key={item.label} className="welcome-cycle-item">
                <span
                  className="welcome-cycle-mark"
                  style={item.area === 'other' ? undefined : { background: style.soft, color: style.ink }}
                >
                  {item.label}
                </span>
                {index < cycle.length - 1 && <i aria-hidden="true">→</i>}
              </span>
            );
          })}
          <span className="welcome-cycle-caption">从今天起，一轮一轮来。</span>
        </div>

        <div className="welcome-bottom">
          <button type="button" className="welcome-cta" onClick={onEnter}>
            进入练迹
            <ArrowUpRight size={20} />
          </button>
          <div className="welcome-features">
            <span><ShieldCheck size={16} />无需注册</span>
            <span><CloudOff size={16} />数据只留在这台设备</span>
            <span><RefreshCcw size={16} />可添加到 iPhone 主屏幕</span>
          </div>
        </div>
      </div>
    </div>
  );
}
