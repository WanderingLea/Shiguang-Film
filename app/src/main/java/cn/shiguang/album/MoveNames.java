package cn.shiguang.album;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.function.Predicate;

/** Filename policy, independent of Android so it can be tested without touching photos. */
final class MoveNames {
    static String extension(String original){int dot=original.lastIndexOf('.');return dot>0&&dot<original.length()-1?original.substring(dot):"";}
    static String valid(String name){
        if(name==null||name.isEmpty()||!name.equals(name.trim())||name.startsWith(".")||name.endsWith(".")||name.getBytes(StandardCharsets.UTF_8).length>240)throw new IllegalArgumentException("请输入有效文件名（不超过 240 字节）");
        for(char c:name.toCharArray())if(c<32||"\\/:*?\"<>|".indexOf(c)>=0)throw new IllegalArgumentException("文件名不能包含路径或特殊符号");
        return name;
    }
    static String manual(String original,String input){
        if(input==null)throw new IllegalArgumentException("请输入新文件名");
        String name=input.trim(),ext=extension(original);if(name.isEmpty())throw new IllegalArgumentException("请输入新文件名");
        if(!ext.isEmpty()&&!name.toLowerCase(Locale.ROOT).endsWith(ext.toLowerCase(Locale.ROOT)))name+=ext;
        return valid(name);
    }
    static String suffix(String original,int number){
        if(number<1)throw new IllegalArgumentException("编号无效");
        String ext=extension(original),base=original.substring(0,original.length()-ext.length()),tail="_"+number+ext;
        while(!base.isEmpty()&&(base+tail).getBytes(StandardCharsets.UTF_8).length>240)base=base.substring(0,base.offsetByCodePoints(base.length(),-1));
        return valid(base+tail);
    }
    static String available(String original,Predicate<String> occupied){
        for(int n=1;n<=10000;n++){String name=suffix(original,n);if(!occupied.test(name))return name;}
        throw new IllegalArgumentException("同名编号过多，请手动输入新文件名");
    }
    static final class Conflict extends IllegalArgumentException {
        Conflict(){super("目标中有同名文件，未覆盖；可选择重命名并移入");}
    }
}
