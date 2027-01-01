import { Picture } from './MemberCard';
import { serif, wide } from './Words';

// The card of a rival. A beaten one loses its colour and gets a stamp.
export default function RivalCard({ rival, beaten, className }) {
  return (
    <Picture look={{ rival: rival.id }} tilt className={className}>
      {beaten && <span className="absolute inset-x-[5.3%] bottom-[2.4%] top-[6.2%] rounded-[3cqw] bg-ink/35 backdrop-grayscale" />}
      <span className={`${serif.className} absolute inset-x-[9%] bottom-[4%] flex h-[12%] items-center justify-center text-white`} style={{ fontSize: wide(Math.min(7.4, 150 / rival.name.length)) }}>{rival.name}</span>
      {beaten && <span className={`${serif.className} absolute left-1/2 top-[44%] -translate-x-1/2 -rotate-12 whitespace-nowrap rounded-[2cqw] border-[.9cqw] border-white bg-brand px-[5cqw] py-[1.5cqw] text-white`} style={{ fontSize: wide(11) }}>Beaten</span>}
    </Picture>
  );
}
