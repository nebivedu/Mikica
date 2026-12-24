// A sharp screen as big as a MacBook Air's for test Macs that have none: screen WIDTH HEIGHT. It is there as long as this runs. Only for tests.
#import <Foundation/Foundation.h>
#import <CoreGraphics/CoreGraphics.h>

@interface CGVirtualDisplayDescriptor : NSObject
@property(retain, nonatomic) dispatch_queue_t queue;
@property(retain, nonatomic) NSString *name;
@property(nonatomic) unsigned int maxPixelsWide, maxPixelsHigh, productID, vendorID, serialNum;
@property(nonatomic) CGSize sizeInMillimeters;
@end
@interface CGVirtualDisplayMode : NSObject
- (instancetype)initWithWidth:(unsigned int)width height:(unsigned int)height refreshRate:(double)rate;
@end
@interface CGVirtualDisplaySettings : NSObject
@property(nonatomic) unsigned int hiDPI;
@property(retain, nonatomic) NSArray *modes;
@end
@interface CGVirtualDisplay : NSObject
@property(readonly, nonatomic) CGDirectDisplayID displayID;
- (instancetype)initWithDescriptor:(CGVirtualDisplayDescriptor *)descriptor;
- (BOOL)applySettings:(CGVirtualDisplaySettings *)settings;
@end

int main(int count, char **words) {
    @autoreleasepool {
        if (count < 3 || !NSClassFromString(@"CGVirtualDisplay")) { puts("no virtual screens here"); return 1; }
        unsigned int width = atoi(words[1]), height = atoi(words[2]);
        CGDirectDisplayID real = CGMainDisplayID();
        CGVirtualDisplayDescriptor *about = [NSClassFromString(@"CGVirtualDisplayDescriptor") new];
        about.queue = dispatch_get_main_queue();
        about.name = @"Test screen";
        about.maxPixelsWide = width * 2; about.maxPixelsHigh = height * 2;
        about.sizeInMillimeters = CGSizeMake(286, 179);
        about.vendorID = 0x1234; about.productID = 0x5678; about.serialNum = 1;
        CGVirtualDisplay *screen = [[NSClassFromString(@"CGVirtualDisplay") alloc] initWithDescriptor:about];
        CGVirtualDisplaySettings *settings = [NSClassFromString(@"CGVirtualDisplaySettings") new];
        settings.hiDPI = 1;
        settings.modes = @[[[NSClassFromString(@"CGVirtualDisplayMode") alloc] initWithWidth:width height:height refreshRate:60]];
        if (!screen || ![screen applySettings:settings]) { puts("the virtual screen was refused"); return 1; }
        [NSThread sleepForTimeInterval:2];
        CGDisplayConfigRef change;
        CGBeginDisplayConfiguration(&change);
        CGConfigureDisplayOrigin(change, screen.displayID, 0, 0);
        CGConfigureDisplayMirrorOfDisplay(change, real, screen.displayID);
        CGError done = CGCompleteDisplayConfiguration(change, kCGConfigureForSession);
        printf("virtual screen %u, set up with code %d\n", screen.displayID, done);
        fflush(stdout);
        [[NSRunLoop mainRunLoop] addPort:[NSPort port] forMode:NSDefaultRunLoopMode];
        [[NSRunLoop mainRunLoop] run];
    }
}
