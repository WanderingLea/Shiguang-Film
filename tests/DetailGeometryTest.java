package cn.shiguang.album;

public final class DetailGeometryTest {
    static void check(boolean value){if(!value)throw new AssertionError();}
    public static void main(String[] args){
        // Every orientation maps every displayed pixel to exactly the expected source pixel.
        for(int o=1;o<=8;o++)for(int y=0;y<5;y++)for(int x=0;x<7;x++){
            int dx=x,dy=y;
            switch(o){case 2:dx=6-x;break;case 3:dx=6-x;dy=4-y;break;case 4:dy=4-y;break;
                case 5:dx=y;dy=x;break;case 6:dx=4-y;dy=x;break;case 7:dx=4-y;dy=6-x;break;case 8:dx=y;dy=6-x;break;}
            int[] r=DetailGeometry.rawRect(7,5,o,dx,dy,1,1);
            check(r[0]==x&&r[1]==y&&r[2]==x+1&&r[3]==y+1);
        }
        for(int o=1;o<=8;o++){
            int[] r=DetailGeometry.rawRect(900,24000,o,0,0,o>=5?24000:900,o>=5?900:24000);
            check(r[0]==0&&r[1]==0&&r[2]==900&&r[3]==24000);
        }
        for(int[] wh:new int[][]{{900,24000},{24000,900},{100000,100000},{1,1000000},{800,1200}}){
            int s=DetailGeometry.sample(wh[0],wh[1],1200,1800,2000000);
            check((long)((wh[0]+s-1)/s)*((wh[1]+s-1)/s)<=2000000);
            check(Math.max((wh[0]+s-1)/s,(wh[1]+s-1)/s)<=4096);
        }
        check(DetailGeometry.sample(900,1200,900,1200,2000000)==1);
        try{DetailGeometry.rawRect(900,24000,1,-1,0,20,20);throw new AssertionError();}catch(IllegalArgumentException expected){}
        try{DetailGeometry.rawRect(900,24000,1,800,0,200,20);throw new AssertionError();}catch(IllegalArgumentException expected){}
        System.out.println("PASS: region bounds, all 8 orientations and bounded decode size");
    }
}
