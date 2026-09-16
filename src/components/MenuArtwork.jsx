import { ASSETS } from '../assets'
import leatherLamellar from '../assets/ages/origins/artifacts/illustrations/leatherLamellar.png'
import boneCharm from '../assets/ages/origins/artifacts/illustrations/boneCharm.png'
import bronzeArmor from '../assets/ages/bronzeIron/artifacts/illustrations/bronzeArmor.png'
import bronzeEdges from '../assets/ages/bronzeIron/artifacts/illustrations/bronzeEdges.png'
import spearheads from '../assets/ages/bronzeIron/artifacts/illustrations/spearheads.png'
import slingPouch from '../assets/ages/origins/artifacts/illustrations/slingPouch.png'

const artifactArt={leatherLamellar,boneCharm,bronzeArmor,bronzeEdges,spearheads,slingPouch,spearShaft:spearheads}

// These cutouts keep baked-in card labels and neighbouring atlas cards out of menus.
export function ArtifactArtwork({id,name=''}){
  const atlas=['stoneAxeGrip','edgedProjectiles'].includes(id),src=atlas?ASSETS.artifactCards[id]:artifactArt[id]||ASSETS.items?.[id]
  return <div className={`menu-artifact-art ${atlas?'atlas':artifactArt[id]?'cutout':''}`} data-artifact={id}>{src?<img src={src} alt={name}/>:<span aria-hidden="true">✦</span>}</div>
}
