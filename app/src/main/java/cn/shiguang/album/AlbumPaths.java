package cn.shiguang.album;

/** Pure path policy, shared by preparation and post-provider verification. */
final class AlbumPaths {
    static String name(String name){
        if(name==null||name.isEmpty()||!name.equals(name.trim())||name.length()>60||name.startsWith(".")||name.endsWith(".")||name.contains(".."))throw new IllegalArgumentException("请输入有效相册名");
        for(char c:name.toCharArray())if(c<32||"\\/:*?\"<>|".indexOf(c)>=0)throw new IllegalArgumentException("请输入有效相册名");
        return name;
    }
    static String parent(String path){
        if(path==null||!path.endsWith("/")||path.startsWith("/")||path.contains("..")||path.contains("\\")||path.contains("//")||path.indexOf('\0')>=0)throw new IllegalArgumentException("相册目录无效");
        String stripped=path.substring(0,path.length()-1);int slash=stripped.lastIndexOf('/');
        if(slash<1)throw new IllegalArgumentException("存储根目录和顶层系统目录不能在这里改名，请使用系统文件管理器");
        return stripped.substring(0,slash+1);
    }
    static String destination(String path,String name){return parent(path)+name(name)+"/";}
    static boolean within(String path,String root){return path.startsWith(root);}
    static boolean sameTree(String expected,String selected){return expected.equals(selected);}
}
