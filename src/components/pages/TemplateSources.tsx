// The sites the extra meme templates come from, linked wherever those templates are listed (Imgflip's
// free API asks for a link back): the foot of Home's and Explore's lists and the editor's Templates.
import './templateSources.css';

export default function TemplateSources() {
  return (
    <p className="tpl-sources">
      Some templates come from{' '}
      <a href="https://imgflip.com" target="_blank" rel="noopener noreferrer">Imgflip</a>{' '}and{' '}
      <a href="https://memegen.link" target="_blank" rel="noopener noreferrer">memegen.link</a>.
    </p>
  );
}
