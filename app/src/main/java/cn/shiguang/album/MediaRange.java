package cn.shiguang.album;

import java.io.*;

/** Single byte ranges used by WebView media playback; streams never buffer a whole video. */
final class MediaRange {
    final long start,end,total;final boolean partial;
    MediaRange(long start,long end,long total,boolean partial){this.start=start;this.end=end;this.total=total;this.partial=partial;}
    long length(){return end-start+1;}
    static MediaRange parse(String header,long size){
        if(size<=0)throw new IllegalArgumentException("Unknown media size");
        if(header==null||header.isEmpty())return new MediaRange(0,size-1,size,false);
        if(!header.matches("bytes=([0-9]+-[0-9]*|-[0-9]+)"))throw new IllegalArgumentException("Invalid range");
        String[] parts=header.substring(6).split("-",-1);long start,end;
        try{
            if(parts[0].isEmpty()){long suffix=Long.parseLong(parts[1]);if(suffix<=0)throw new IllegalArgumentException("Invalid suffix");start=Math.max(0,size-suffix);end=size-1;}
            else{start=Long.parseLong(parts[0]);end=parts[1].isEmpty()?size-1:Math.min(size-1,Long.parseLong(parts[1]));}
        }catch(NumberFormatException e){throw new IllegalArgumentException("Invalid range");}
        if(start<0||start>=size||end<start)throw new IllegalArgumentException("Unsatisfiable range");
        return new MediaRange(start,end,size,true);
    }
    static InputStream limited(InputStream source,long skip,long length)throws IOException{
        try{long remaining=skip;while(remaining>0){long n=source.skip(remaining);if(n>0)remaining-=n;else{if(source.read()<0)throw new EOFException();remaining--;}}}
        catch(IOException e){source.close();throw e;}
        return new FilterInputStream(source){long left=length;
            @Override public int read()throws IOException{if(left==0)return -1;int value=in.read();if(value>=0)left--;return value;}
            @Override public int read(byte[] b,int off,int len)throws IOException{if(len==0)return 0;if(left==0)return -1;int n=in.read(b,off,(int)Math.min(left,len));if(n>0)left-=n;return n;}
            @Override public long skip(long n)throws IOException{long skipped=in.skip(Math.min(left,Math.max(0,n)));left-=skipped;return skipped;}
            @Override public int available()throws IOException{return (int)Math.min(left,in.available());}
        };
    }
}
