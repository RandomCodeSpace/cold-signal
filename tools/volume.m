// Render the gas parcels off screen. Blender has no GPU context in background mode.
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>

int main(int argc, char **argv) {
  @autoreleasepool {
    id<MTLDevice> device = MTLCreateSystemDefaultDevice();
    NSError *error = nil;
    NSString *shader = [NSString stringWithContentsOfFile:@"tools/volume.metal" encoding:NSUTF8StringEncoding error:&error];
    id<MTLLibrary> lib = [device newLibraryWithSource:shader options:nil error:&error];
    if (!lib) { NSLog(@"%@", error); return 1; }
    id<MTLComputePipelineState> pipe = [device newComputePipelineStateWithFunction:[lib newFunctionWithName:@"volume"] error:&error];
    if (!pipe) { NSLog(@"%@", error); return 1; }
    NSData *input = [[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile];
    int bytes = 16*32*16, fire = atoi(argv[1]);
    id<MTLBuffer> parcels = [device newBufferWithBytes:input.bytes length:bytes options:MTLResourceStorageModeShared];
    id<MTLBuffer> output = [device newBufferWithLength:1024*1024*4 options:MTLResourceStorageModeShared];
    MTLTextureDescriptor *desc = [MTLTextureDescriptor new];
    desc.textureType = MTLTextureType3D;
    desc.pixelFormat = MTLPixelFormatRGBA8Unorm;
    desc.width = desc.height = desc.depth = 64;
    id<MTLTexture> noise = [device newTextureWithDescriptor:desc];
    [noise replaceRegion:MTLRegionMake3D(0,0,0,64,64,64) mipmapLevel:0 slice:0
        withBytes:(char *)input.bytes+bytes bytesPerRow:256 bytesPerImage:16384];
    id<MTLCommandQueue> queue = [device newCommandQueue];
    id<MTLCommandBuffer> cmd = [queue commandBuffer];
    id<MTLComputeCommandEncoder> work = [cmd computeCommandEncoder];
    [work setComputePipelineState:pipe];
    [work setBuffer:parcels offset:0 atIndex:0];
    [work setBuffer:output offset:0 atIndex:1];
    [work setBytes:&fire length:4 atIndex:2];
    [work setTexture:noise atIndex:0];
    [work dispatchThreads:MTLSizeMake(1024,1024,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];
    [work endEncoding];
    [cmd commit];
    [cmd waitUntilCompleted];
    if (cmd.error) { NSLog(@"%@", cmd.error); return 1; }
    fwrite(output.contents,1,output.length,stdout);
  }
}
