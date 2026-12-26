# sheet.sh god turns stances... -> god.jpg
g=$1; t=$2; shift 2; a=(); for s in "$@"; do a+=("s-$g-$s::$g&turn=$t&stance=$s"); done; W=${W:-1500} node /tmp/w/look.mjs "${a[@]}"; python3 - $g "$@" <<'P'
import sys; from PIL import Image
g,*s=sys.argv[1:]; a=[Image.open(f'/tmp/w/s-{g}-{x}.jpg') for x in s]; o=Image.new('RGB',(a[0].width,a[0].height*len(a))); [o.paste(x,(0,x.height*i)) for i,x in enumerate(a)]; o.save(f'/tmp/w/{g}.jpg')
P
