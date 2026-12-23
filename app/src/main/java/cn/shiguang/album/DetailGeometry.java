package cn.shiguang.album;

/** Integer source coordinates, independent of Android for orientation/budget checks. */
final class DetailGeometry {
    static int[] rawRect(int w,int h,int orientation,int x,int y,int width,int height){
        int dw=orientation>=5?h:w,dh=orientation>=5?w:h;
        if(w<=0||h<=0||width<=0||height<=0||x<0||y<0||(long)x+width>dw||(long)y+height>dh)
            throw new IllegalArgumentException("Invalid image region");
        int left=w,top=h,right=0,bottom=0;
        for(int a:new int[]{x,x+width})for(int b:new int[]{y,y+height}){
            int rx=a,ry=b;
            switch(orientation){
                case 2:rx=w-a;break;case 3:rx=w-a;ry=h-b;break;case 4:ry=h-b;break;
                case 5:rx=b;ry=a;break;case 6:rx=b;ry=h-a;break;
                case 7:rx=w-b;ry=h-a;break;case 8:rx=w-b;ry=a;break;
            }
            left=Math.min(left,rx);right=Math.max(right,rx);top=Math.min(top,ry);bottom=Math.max(bottom,ry);
        }
        return new int[]{left,top,right,bottom};
    }
    static int sample(int w,int h,int targetW,int targetH,int pixels){
        int s=1;targetW=Math.max(1,targetW);targetH=Math.max(1,targetH);
        // Prefer the next larger sample for detail, but always obey the allocation ceiling.
        while(s<1<<29&&((long)((w+s-1)/s)*((h+s-1)/s)>pixels||Math.max((w+s-1)/s,(h+s-1)/s)>4096||
                (w/(s*2)>=targetW&&h/(s*2)>=targetH)))s*=2;
        return s;
    }
}
