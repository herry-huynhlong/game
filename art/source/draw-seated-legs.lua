local stem = app.params["out"] or "."
local sprite = Sprite(64, 96, ColorMode.RGB)
local shadow = sprite.layers[1]
shadow.name = "Bóng tiếp xúc"
local robe = sprite:newLayer()
robe.name = "Vạt áo và chân khoanh"
local shoes = sprite:newLayer()
shoes.name = "Giày và nếp gần"

local function ink(value)
  return Color{r=value,g=value,b=value,a=255}
end

local function polygon(img,c,points,dx,dy)
  local top,bottom=96,0
  for _,p in ipairs(points) do top=math.min(top,p[2]+dy); bottom=math.max(bottom,p[2]+dy) end
  for y=top,bottom-1 do
    local crossings={}
    for i,p in ipairs(points) do
      local q=points[i%#points+1]
      local py,qy=p[2]+dy,q[2]+dy
      if (py>y+.5)~=(qy>y+.5) then
        crossings[#crossings+1]=p[1]+dx+(q[1]-p[1])*(y+.5-py)/(qy-py)
      end
    end
    table.sort(crossings)
    for i=1,#crossings-1,2 do
      for x=math.floor(crossings[i]+.5),math.floor(crossings[i+1]+.5)-1 do
        img:drawPixel(x,y,c)
      end
    end
  end
end

local atlas=Image(512,384,ColorMode.RGB)
local directionNames={"Nam","Bắc","Tây","Đông"}
local phases={
  {20,3,3},{18,4,3},{16,5,4},{14,7,4},{12,8,4},{11,9,3},{10,9,2},{10,9,1},
}
for dir=1,4 do
  for i,pose in ipairs(phases) do
    local frame=dir==1 and i==1 and sprite.frames[1] or sprite:newEmptyFrame()
    frame.duration=i==8 and 0.50 or 0.065
    local a,b,c=Image(64,96,ColorMode.RGB),Image(64,96,ColorMode.RGB),Image(64,96,ColorMode.RGB)
    local left,raise,swing=pose[1],pose[2],pose[3]
    local side=dir>=3 and (dir==3 and -1 or 1) or 0
    local dx=side*2
    polygon(a,Color{r=24,g=43,b=42,a=170},{{left-2,92},{21,90},{44,90},{65-left,92},{49,95},{15,95}},dx,0)
    polygon(b,ink(32),{{left,87},{left+3,81},{23,83-raise},{31,80},{40,82-raise},
      {61-left,83},{64-left,88},{51,93},{17,93}},dx,0)
    polygon(b,ink(64),{{left+2,87},{left+5,82},{23,84-raise},{34,82},{41,83-raise},
      {60-left,84},{62-left,87},{48,91},{17,91}},dx,0)
    polygon(b,ink(96),{{left+3,87},{20,84-raise},{24,84-raise},{29,83},{33+swing,86},{24,90},{16,90}},dx,0)
    polygon(b,ink(128),{{left+4,86},{21,85-raise},{24,86-raise},{26,83},{21,85},{19,88}},dx,0)
    polygon(b,ink(96),{{27,88},{36,84},{41,84-raise},{47,85-raise},{60-left,86},{51,90},{34,92}},dx,0)
    polygon(b,ink(128),{{34,88},{39,86},{42,85-raise},{46,86-raise},{45,84},{41,88}},dx,0)
    if dir~=2 then
      polygon(c,ink(32),{{20+side,88},{25+side,85},{31+swing,87},{32+swing,90},{27,92},{16,91}},dx,0)
      polygon(c,ink(64),{{20,89},{25,87},{31,88},{29,90},{19,91}},dx,0)
      polygon(c,ink(160),{{22,88},{25,87},{27,88},{22,89}},dx,0)
    else
      polygon(c,ink(32),{{22,90},{30,88},{42,89},{46,91},{38,92},{24,92}},0,0)
    end
    sprite:newCel(shadow,frame,a,Point(0,0))
    sprite:newCel(robe,frame,b,Point(0,0))
    sprite:newCel(shoes,frame,c,Point(0,0))
    local dest=Point((i-1)*64,(dir-1)*96)
    atlas:drawImage(a,dest); atlas:drawImage(b,dest); atlas:drawImage(c,dest)
  end
  local tag=sprite:newTag((dir-1)*8+1,dir*8)
  tag.name=directionNames[dir]
end
sprite:saveAs(stem.."/seated-legs.aseprite")
atlas:saveAs(stem.."/seated-legs.png")
