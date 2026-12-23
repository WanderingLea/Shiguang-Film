package cn.shiguang.album;

public final class PerformanceBudgetTest {
    private static void check(boolean value,String message){if(!value)throw new AssertionError(message);}
    public static void main(String[] args){
        for(int heap:new int[]{16,32,64,96,128,256,512,1024,2048}){
            int previous=0;
            for(int level=0;level<=4;level++){
                PerformanceBudget p=new PerformanceBudget(level,heap);
                check(p.cacheMb<=heap/5,"cache exceeds heap guard");
                check(p.cacheMb>=previous&&p.cacheMb<=128,"budget must be monotonic and bounded");
                check(p.preload>=1&&p.preload<=4,"unbounded neighbor preload");
                check(p.previewPixels<=4000000,"unbounded decode allocation");
                previous=p.cacheMb;
            }
        }
        check(new PerformanceBudget(-10,256).level==0,"negative level");
        check(new PerformanceBudget(99,256).level==4,"high level");
        check(new PerformanceBudget(4,512).cacheMb==102,"actual cache must report cap");
        check(new PerformanceBudget(4,1024).preload==4,"high budget preload");
        check(new PerformanceBudget(4,64).previewEdge==1920,"small heap decode guard");
        System.out.println("PASS: cache ceilings, all levels, memory classes, preload and decode bounds.");
    }
}
