package cn.shiguang.album;

/** Pure policy: encoded-image cache is a ceiling, never a promise of total process memory. */
final class PerformanceBudget {
    final int level,cacheMb,preload,previewEdge,previewPixels;
    PerformanceBudget(int requested,int heapMb){
        level=Math.max(0,Math.min(4,requested));
        int safeHeap=Math.max(16,heapMb);
        cacheMb=Math.min(new int[]{16,32,64,96,128}[level],Math.max(2,safeHeap/5));
        preload=Math.min(new int[]{1,1,2,3,4}[level],Math.max(1,cacheMb/24));
        previewEdge=(level==0||safeHeap<128)?1920:2560;
        previewPixels=(level==0||safeHeap<128)?2000000:4000000;
    }
    String key(){return previewEdge+":"+previewPixels;}
}
