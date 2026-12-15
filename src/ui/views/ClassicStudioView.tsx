import Deck from '@/ui/components/Deck';
import CenterColumn from '@/ui/components/center/CenterColumn';

export default function ClassicStudioView({ studio }: { studio: boolean }) {
  const variant = studio ? 'studio' : 'classic';
  return (
    <div className={`console-view classic-view ${studio ? 'is-studio' : 'is-classic'}`}>
      <Deck side="A" variant={variant} />
      <CenterColumn studio={studio} />
      <Deck side="B" variant={variant} />
    </div>
  );
}
