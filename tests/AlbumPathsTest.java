package cn.shiguang.album;
public final class AlbumPathsTest {
    private static void require(boolean value){if(!value)throw new AssertionError();}
    public static void main(String[] args){
        require(AlbumPaths.destination("DCIM/Camera/","旅行").equals("DCIM/旅行/"));
        require(AlbumPaths.destination("Pictures/A/Child/","B").equals("Pictures/A/B/"));
        require(AlbumPaths.within("Pictures/A/Child/","Pictures/A/"));
        require(!AlbumPaths.within("Pictures/AB/","Pictures/A/"));
        require(AlbumPaths.sameTree("primary:Pictures","primary:Pictures"));
        require(!AlbumPaths.sameTree("primary:Pictures","1234-5678:Pictures"));
        require(!AlbumPaths.sameTree("primary:Pictures","primary:Pictures/Other"));
        for(String bad:new String[]{"","..",".hidden","a/b","a\\b","a\nb\nc","a."," a","a:b"}){
            try{AlbumPaths.name(bad);throw new AssertionError("accepted "+bad);}catch(IllegalArgumentException expected){}
        }
        for(String bad:new String[]{"","Pictures/","/Pictures/A/","Pictures/../A/","Pictures//A/","Pictures/A"}){
            try{AlbumPaths.destination(bad,"new");throw new AssertionError("accepted "+bad);}catch(IllegalArgumentException expected){}
        }
        System.out.println("PASS: rename path, nested albums, parent identity, storage volume, reserved roots and invalid names.");
    }
}
