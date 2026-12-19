import {storyImage} from "@/lib/communities/story-image";

export function StoryPreview({id, large=false, course}:{id:string;large?:boolean;course?:string}){
  const jo=!course && id==="african-american";
  return <span style={{display:large?"block":"inline-block",position:"relative",overflow:"hidden",verticalAlign:"middle",width:large?"100%":"min(36%,9rem)",aspectRatio:large?"2.76":"1.6",marginRight:large?0:16,borderRadius:large?14:8}}>
    <img loading={large?"eager":"lazy"} src={course||storyImage(id,large?"md":"sm")} alt={large&&jo?"Denise and Aunt Jo sharing a laugh on the front steps.":""}
      style={{position:"absolute",right:0,top:0,width:jo&&!large?"175%":"100%",maxWidth:"none",height:jo?"auto":"100%",objectFit:"cover",objectPosition:"50% 32%"}}/>
  </span>
}
